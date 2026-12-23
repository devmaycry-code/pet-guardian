<?php

namespace App\Services\Sponsorship;

use App\Enums\DonationStatus;
use App\Enums\SponsorshipStatus;
use App\Exceptions\PaymentGatewayException;
use App\Models\Donation;
use App\Models\Sponsorship;
use App\Models\User;
use App\Services\Payments\PaymentSimulation;
use App\Services\Payments\StripeGatewayService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Stripe is the source of truth for paid supports: actions and events read the subscription again
 * and go through syncFromSubscription, which makes repeated or out-of-order events harmless.
 */
class SponsorshipService
{
    private const ENDED = ['canceled', 'incomplete_expired'];

    public function __construct(private readonly StripeGatewayService $stripe) {}

    /**
     * Local support, never charged. Exists only for demos in development environments.
     */
    public function createSimulated(User $user, array $data): Sponsorship
    {
        if (! PaymentSimulation::enabled()) {
            throw PaymentGatewayException::notConfigured();
        }

        return $this->withTargetLock($user, $data, function (array $target) use ($user, $data): Sponsorship {
            $this->releasePrevious($target);

            $sponsorship = Sponsorship::updateOrCreate($target, $this->freshAttributes($target, $data) + [
                'gateway' => null,
                'gateway_status' => null,
                'status' => SponsorshipStatus::ACTIVE,
                'next_billing_at' => now()->addMonth(),
                'last_billed_at' => now(),
            ]);

            if ($sponsorship->wasRecentlyCreated) {
                Donation::create($this->donationAttributes($sponsorship) + [
                    'user_id' => $user->id,
                    'amount' => $sponsorship->monthly_amount,
                    'payment_method' => 'simulation_card',
                    'external_id' => 'sim_'.Str::uuid(),
                ]);
            }

            return $this->show($sponsorship);
        });
    }

    public function createCheckout(User $user, array $data): array
    {
        if (! $this->stripe->checkoutConfigured()) {
            return ['sponsorship' => $this->createSimulated($user, $data), 'checkout_url' => null];
        }

        return $this->withTargetLock($user, $data, function (array $target) use ($user, $data): array {
            $this->releasePrevious($target);

            // If Stripe fails, the transaction rolls back: no pending support is left without a checkout.
            return DB::transaction(function () use ($target, $data, $user): array {
                $sponsorship = Sponsorship::updateOrCreate($target, $this->freshAttributes($target, $data) + [
                    'gateway' => 'stripe',
                    'gateway_status' => 'pending_checkout',
                    'status' => SponsorshipStatus::PENDING_CHECKOUT,
                    'next_billing_at' => null,
                    'last_billed_at' => null,
                ]);

                $session = $this->stripe->createCheckoutSession($sponsorship, $user);
                $sponsorship->update(['checkout_session_id' => $session['id']]);

                return ['sponsorship' => $this->show($sponsorship), 'checkout_url' => $session['url']];
            });
        });
    }

    public function my(User $user): Collection
    {
        return Sponsorship::query()
            ->where('user_id', $user->id)
            ->with(['pet.organization', 'organization', 'donations'])
            ->latest()
            ->get();
    }

    public function show(Sponsorship $sponsorship): Sponsorship
    {
        return $sponsorship->load(['pet.organization', 'organization', 'donations']);
    }

    public function pause(Sponsorship $sponsorship): Sponsorship
    {
        $this->requireStatus($sponsorship, SponsorshipStatus::ACTIVE, 'Somente um apoio ativo pode ser pausado.');

        if ($sponsorship->stripe_subscription_id) {
            $this->stripe->pauseSubscription($sponsorship->stripe_subscription_id);

            return $this->refreshFromStripe($sponsorship);
        }

        $sponsorship->update(['status' => SponsorshipStatus::PAUSED, 'paused_at' => now()]);

        return $this->show($sponsorship);
    }

    public function resume(Sponsorship $sponsorship): Sponsorship
    {
        $this->requireStatus($sponsorship, SponsorshipStatus::PAUSED, 'Somente um apoio pausado pode ser retomado.');

        if ($sponsorship->stripe_subscription_id) {
            $this->stripe->resumeSubscription($sponsorship->stripe_subscription_id);

            return $this->refreshFromStripe($sponsorship);
        }

        $sponsorship->update([
            'status' => SponsorshipStatus::ACTIVE,
            'paused_at' => null,
            'next_billing_at' => now()->addMonth(),
        ]);

        return $this->show($sponsorship);
    }

    public function cancel(Sponsorship $sponsorship): Sponsorship
    {
        $subscriptionId = $sponsorship->stripe_subscription_id ?? $this->closeCheckout($sponsorship);

        if ($subscriptionId) {
            $this->stripe->cancelSubscription($subscriptionId);
        }

        $sponsorship->update([
            'stripe_subscription_id' => $subscriptionId,
            'status' => SponsorshipStatus::CANCELED,
            'gateway_status' => $sponsorship->gateway ? 'canceled' : null,
            'canceled_at' => $sponsorship->canceled_at ?? now(),
        ]);

        return $this->show($sponsorship);
    }

    public function handleStripeEvent(string $type, array $object): void
    {
        match ($type) {
            'checkout.session.completed',
            'checkout.session.async_payment_succeeded' => $this->handleCheckoutSession($object),
            'checkout.session.async_payment_failed' => $this->handleCheckoutSession($object, paymentFailed: true),
            'checkout.session.expired' => $this->handleCheckoutExpired($object),
            'invoice.paid',
            'invoice.payment_succeeded' => $this->handleSubscriptionEvent($this->invoiceSubscriptionId($object), $object),
            'invoice.payment_failed' => $this->handleSubscriptionEvent($this->invoiceSubscriptionId($object)),
            'customer.subscription.updated',
            'customer.subscription.deleted' => $this->handleSubscriptionEvent($object['id'] ?? null),
            default => null,
        };
    }

    /**
     * Fixes whatever the webhooks missed: current subscriptions and unresolved checkouts.
     */
    public function reconcile(): int
    {
        if (! $this->stripe->hasSecret()) {
            return 0;
        }

        $processed = 0;

        Sponsorship::query()
            ->where('gateway', 'stripe')
            ->where('status', '!=', SponsorshipStatus::CANCELED->value)
            ->eachById(function (Sponsorship $sponsorship) use (&$processed): void {
                try {
                    if ($sponsorship->stripe_subscription_id) {
                        $this->refreshFromStripe($sponsorship);
                    } elseif ($sponsorship->checkout_session_id) {
                        $session = $this->stripe->retrieveCheckoutSession($sponsorship->checkout_session_id);
                        ($session['status'] ?? null) === 'expired'
                            ? $this->handleCheckoutExpired($session)
                            : $this->handleCheckoutSession($session);
                    }

                    $processed++;
                } catch (Throwable $exception) {
                    report($exception);
                }
            }, 50);

        return $processed;
    }

    private function handleCheckoutSession(array $session, bool $paymentFailed = false): void
    {
        $sponsorship = Sponsorship::query()->where('checkout_session_id', $session['id'] ?? '')->first();
        $subscriptionId = $session['subscription'] ?? null;

        if (! $sponsorship || ! is_string($subscriptionId)) {
            return;
        }

        $this->syncFromSubscription($sponsorship, $this->stripe->retrieveSubscription($subscriptionId));

        if ($paymentFailed && $sponsorship->refresh()->status === SponsorshipStatus::PENDING_CHECKOUT) {
            $sponsorship->update(['status' => SponsorshipStatus::PAYMENT_FAILED]);
        }
    }

    private function handleCheckoutExpired(array $session): void
    {
        Sponsorship::query()
            ->where('checkout_session_id', $session['id'] ?? '')
            ->where('status', SponsorshipStatus::PENDING_CHECKOUT->value)
            ->whereNull('stripe_subscription_id')
            ->update([
                'status' => SponsorshipStatus::CANCELED->value,
                'gateway_status' => 'checkout_expired',
                'canceled_at' => now(),
            ]);
    }

    private function handleSubscriptionEvent(?string $subscriptionId, ?array $paidInvoice = null): void
    {
        if (! $subscriptionId) {
            return;
        }

        $subscription = $this->stripe->retrieveSubscription($subscriptionId);
        // The subscription may arrive before the checkout event that would link it to the support.
        $sponsorship = Sponsorship::query()->where('stripe_subscription_id', $subscriptionId)->first()
            ?? Sponsorship::query()->where('gateway', 'stripe')->find((int) ($subscription['metadata']['sponsorship_id'] ?? 0));

        if (! $sponsorship) {
            return;
        }

        if ($paidInvoice) {
            $this->recordPaidInvoice($sponsorship, $paidInvoice);
        }

        $this->syncFromSubscription($sponsorship, $subscription);
    }

    private function refreshFromStripe(Sponsorship $sponsorship): Sponsorship
    {
        $this->syncFromSubscription($sponsorship, $this->stripe->retrieveSubscription($sponsorship->stripe_subscription_id));

        return $this->show($sponsorship->refresh());
    }

    private function syncFromSubscription(Sponsorship $sponsorship, array $subscription): void
    {
        DB::transaction(function () use ($sponsorship, $subscription): void {
            $current = Sponsorship::query()->lockForUpdate()->findOrFail($sponsorship->id);
            $stripeStatus = $subscription['status'] ?? '';
            $ended = in_array($stripeStatus, self::ENDED, true);

            // An event from a previous subscription must not change the current support.
            if ($current->stripe_subscription_id !== $subscription['id']
                && ($current->stripe_subscription_id !== null
                    || $current->status !== SponsorshipStatus::PENDING_CHECKOUT
                    || $ended)) {
                return;
            }

            $invoice = $subscription['latest_invoice'] ?? null;
            $paid = is_array($invoice) && ($invoice['status'] ?? null) === 'paid';

            if ($paid) {
                $this->recordPaidInvoice($current, $invoice);
            }

            $status = match (true) {
                $ended => SponsorshipStatus::CANCELED,
                in_array($stripeStatus, ['past_due', 'unpaid'], true) => SponsorshipStatus::PAYMENT_FAILED,
                $stripeStatus === 'incomplete' => SponsorshipStatus::PENDING_CHECKOUT,
                // Payment methods with delayed confirmation: the subscription exists, but nothing was paid yet.
                ! $paid && $current->last_billed_at === null => $current->status,
                $stripeStatus === 'paused' || ! empty($subscription['pause_collection']) => SponsorshipStatus::PAUSED,
                default => SponsorshipStatus::ACTIVE,
            };

            $periodEnd = $subscription['items']['data'][0]['current_period_end'] ?? $subscription['current_period_end'] ?? null;

            $current->update([
                'stripe_subscription_id' => $subscription['id'],
                'stripe_customer_id' => is_string($subscription['customer'] ?? null) ? $subscription['customer'] : $current->stripe_customer_id,
                'status' => $status,
                'gateway_status' => $stripeStatus,
                'next_billing_at' => $periodEnd ? Carbon::createFromTimestamp((int) $periodEnd) : $current->next_billing_at,
                'paused_at' => $status === SponsorshipStatus::PAUSED ? ($current->paused_at ?? now()) : null,
                'canceled_at' => $status === SponsorshipStatus::CANCELED ? ($current->canceled_at ?? now()) : null,
                'last_gateway_event_at' => now(),
            ]);
        });
    }

    /**
     * The only source of Stripe donations. The invoice identifies the payment, so repeating is harmless.
     */
    private function recordPaidInvoice(Sponsorship $sponsorship, array $invoice): void
    {
        $amount = (int) ($invoice['amount_paid'] ?? 0);

        if ($amount <= 0) {
            return;
        }

        $donation = Donation::query()->createOrFirst(
            ['stripe_invoice_id' => $invoice['id']],
            $this->donationAttributes($sponsorship) + [
                'user_id' => $sponsorship->user_id,
                'amount' => $amount / 100,
                'payment_method' => 'card',
                'external_id' => $invoice['id'],
            ]
        );

        if ($donation->wasRecentlyCreated) {
            Sponsorship::query()->whereKey($sponsorship->id)->update(['last_billed_at' => now()]);
        }
    }

    /**
     * Makes sure nothing keeps charging before the support record is reused.
     */
    private function releasePrevious(array $target): void
    {
        $previous = Sponsorship::query()->where($target)->first();

        if (! $previous) {
            return;
        }

        $subscriptionId = $previous->stripe_subscription_id;

        if (! $subscriptionId && $previous->status === SponsorshipStatus::PENDING_CHECKOUT) {
            $subscriptionId = $this->closeCheckout($previous);
        }

        if (! $subscriptionId) {
            return;
        }

        $subscription = $this->stripe->retrieveSubscription($subscriptionId);

        if (in_array($subscription['status'] ?? null, self::ENDED, true)) {
            return;
        }

        if ($previous->status === SponsorshipStatus::CANCELED) {
            $this->stripe->cancelSubscription($subscriptionId);

            return;
        }

        $this->syncFromSubscription($previous, $subscription);

        throw ValidationException::withMessages([
            'support' => ['Você já tem um apoio em andamento para este perfil. Cancele o atual antes de criar outro.'],
        ]);
    }

    /**
     * Closes the open checkout. If it was already completed, returns the created subscription.
     */
    private function closeCheckout(Sponsorship $sponsorship): ?string
    {
        if ($sponsorship->status !== SponsorshipStatus::PENDING_CHECKOUT || ! $sponsorship->checkout_session_id) {
            return null;
        }

        $session = $this->stripe->retrieveCheckoutSession($sponsorship->checkout_session_id);

        if (($session['status'] ?? null) === 'open') {
            $this->stripe->expireCheckoutSession($sponsorship->checkout_session_id);

            return null;
        }

        return is_string($session['subscription'] ?? null) ? $session['subscription'] : null;
    }

    private function withTargetLock(User $user, array $data, callable $callback): mixed
    {
        $type = isset($data['organization_id']) ? 'organization' : 'pet';
        $target = [
            'user_id' => $user->id,
            'target_type' => $type,
            'target_identifier' => (string) $data["{$type}_id"],
        ];

        return Cache::lock('support:'.implode(':', $target), 90)->block(10, fn () => $callback($target));
    }

    private function freshAttributes(array $target, array $data): array
    {
        return [
            'pet_id' => $target['target_type'] === 'pet' ? (int) $target['target_identifier'] : null,
            'monthly_amount' => $data['monthly_amount'],
            'checkout_session_id' => null,
            'stripe_customer_id' => null,
            'stripe_subscription_id' => null,
            'started_at' => now(),
            'paused_at' => null,
            'canceled_at' => null,
            'last_gateway_event_at' => null,
        ];
    }

    private function donationAttributes(Sponsorship $sponsorship): array
    {
        return [
            'pet_id' => $sponsorship->pet_id,
            'sponsorship_id' => $sponsorship->id,
            'target_type' => $sponsorship->target_type,
            'target_identifier' => $sponsorship->target_identifier,
            'status' => DonationStatus::PAID,
        ];
    }

    private function invoiceSubscriptionId(array $invoice): ?string
    {
        $subscription = $invoice['parent']['subscription_details']['subscription'] ?? $invoice['subscription'] ?? null;

        return is_string($subscription) ? $subscription : null;
    }

    private function requireStatus(Sponsorship $sponsorship, SponsorshipStatus $status, string $message): void
    {
        if ($sponsorship->status !== $status) {
            throw ValidationException::withMessages(['support' => [$message]]);
        }
    }
}
