<?php

namespace Tests\Feature;

use App\Enums\SponsorshipStatus;
use App\Enums\UserRole;
use App\Models\Donation;
use App\Models\Organization;
use App\Models\Sponsorship;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class StripeGatewayApiTest extends TestCase
{
    use RefreshDatabase;

    /** @var array<string, array{0: array, 1?: int}> Respostas do Stripe por "METODO caminho". */
    private array $stripe = [];

    private User $user;

    private Organization $organization;

    protected function setUp(): void
    {
        parent::setUp();

        config()->set('services.stripe', [
            'secret' => 'rk_test_123',
            'webhook_secret' => 'whsec_test_123',
            'currency' => 'brl',
            'checkout_success_url' => 'http://localhost:5173/supports?checkout=success',
            'checkout_cancel_url' => 'http://localhost:5173/supports?checkout=cancelled',
        ]);

        Http::fake(function (Request $request) {
            [$body, $status] = ($this->stripe[$this->key($request)] ?? [['error' => 'nao previsto'], 500]) + [1 => 200];

            return Http::response($body, $status);
        });

        $this->user = User::factory()->create(['role' => UserRole::USER]);
        $this->organization = User::factory()->create(['role' => UserRole::ONG])->organization()->create([
            'name' => 'ONG Teste', 'slug' => 'ong-teste', 'description' => 'Teste',
            'city' => 'Curitiba', 'state' => 'PR', 'verified' => true,
        ]);
    }

    public function test_checkout_creates_pending_support_with_pinned_api_version(): void
    {
        $this->stripe['POST checkout/sessions'] = [['id' => 'cs_1', 'url' => 'https://checkout.stripe.test/1']];

        $this->checkout()
            ->assertCreated()
            ->assertJsonPath('result.checkout_url', 'https://checkout.stripe.test/1')
            ->assertJsonPath('result.sponsorship.status', 'PENDING_CHECKOUT')
            ->assertJsonPath('result.sponsorship.checkout_session_id', 'cs_1');

        Http::assertSent(fn (Request $request): bool => $request->hasHeader('Stripe-Version', '2026-12-16.endive')
            && $request['line_items[0][price_data][unit_amount]'] == 4990
            && ! str_contains($request->body(), 'payment_method_types'));
        $this->assertDatabaseCount('donations', 0);
    }

    public function test_checkout_failure_does_not_create_support(): void
    {
        $this->stripe['POST checkout/sessions'] = [['error' => []], 500];

        $this->checkout()->assertStatus(502)->assertJsonStructure(['errors' => ['payment']]);

        $this->assertDatabaseCount('sponsorships', 0);
        $this->assertDatabaseCount('donations', 0);
    }

    public function test_without_stripe_and_simulation_no_support_is_created(): void
    {
        config()->set('services.stripe.secret', null);
        config()->set('services.payments.simulation_enabled', false);

        $this->checkout()->assertStatus(503);
        $this->actingAs($this->user, 'api')->postJson('/api/sponsorships', $this->payload())->assertStatus(503);

        $this->assertDatabaseCount('sponsorships', 0);
    }

    public function test_new_checkout_is_refused_while_a_subscription_is_active(): void
    {
        $this->sponsorship();
        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription()];

        $this->checkout()->assertStatus(422)->assertJsonStructure(['errors' => ['support']]);

        $this->assertDatabaseHas('sponsorships', ['stripe_subscription_id' => 'sub_1', 'status' => 'ACTIVE']);
        $this->assertNotSent('POST checkout/sessions');
    }

    public function test_new_checkout_expires_the_open_one(): void
    {
        $this->pendingSponsorship();
        $this->stripe = [
            'GET checkout/sessions/cs_1' => [['id' => 'cs_1', 'status' => 'open']],
            'POST checkout/sessions/cs_1/expire' => [['id' => 'cs_1', 'status' => 'expired']],
            'POST checkout/sessions' => [['id' => 'cs_2', 'url' => 'https://checkout.stripe.test/2']],
        ];

        $this->checkout()->assertCreated();

        $this->assertSentTo('POST checkout/sessions/cs_1/expire');
        $this->assertDatabaseHas('sponsorships', ['checkout_session_id' => 'cs_2', 'status' => 'PENDING_CHECKOUT']);
    }

    public function test_new_checkout_after_cancellation_ignores_events_from_the_old_subscription(): void
    {
        $this->sponsorship(['status' => 'CANCELED', 'canceled_at' => now()]);
        $old = $this->subscription(['status' => 'canceled']);
        $this->stripe = [
            'GET subscriptions/sub_1' => [$old],
            'POST checkout/sessions' => [['id' => 'cs_2', 'url' => 'https://checkout.stripe.test/2']],
        ];
        $this->checkout()->assertCreated();

        $this->webhook('customer.subscription.deleted', $old)->assertOk();

        $this->assertDatabaseHas('sponsorships', [
            'checkout_session_id' => 'cs_2', 'stripe_subscription_id' => null, 'status' => 'PENDING_CHECKOUT',
        ]);
    }

    public function test_paid_checkout_events_register_a_single_donation_in_any_order(): void
    {
        $sponsorship = $this->pendingSponsorship();
        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription([
            'metadata' => ['sponsorship_id' => (string) $sponsorship->id],
        ])];
        $session = ['id' => 'cs_1', 'subscription' => 'sub_1', 'payment_status' => 'paid'];

        // The invoice arrives before the checkout, and both are repeated.
        $this->webhook('invoice.paid', $this->invoice())->assertOk()->assertExactJson([
            'title' => 'Sucesso', 'status' => 200, 'result' => ['handled' => true],
        ]);
        $this->webhook('checkout.session.completed', $session)->assertOk();
        $this->webhook('invoice.payment_succeeded', $this->invoice())->assertOk();
        $this->webhook('checkout.session.completed', $session)->assertOk();

        $sponsorship->refresh();
        $this->assertSame(SponsorshipStatus::ACTIVE, $sponsorship->status);
        $this->assertSame('sub_1', $sponsorship->stripe_subscription_id);
        $this->assertSame('cus_1', $sponsorship->stripe_customer_id);
        $this->assertTrue($sponsorship->next_billing_at->isFuture());
        $this->assertSame(1, Donation::count());
        $this->assertDatabaseHas('donations', ['stripe_invoice_id' => 'in_1', 'amount' => 49.90, 'status' => 'PAID']);
    }

    public function test_unpaid_checkout_stays_pending_until_payment_is_confirmed(): void
    {
        $sponsorship = $this->pendingSponsorship();
        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription([
            'latest_invoice' => ['status' => 'open'] + $this->invoice(),
        ])];
        $session = ['id' => 'cs_1', 'subscription' => 'sub_1', 'payment_status' => 'unpaid'];

        $this->webhook('checkout.session.completed', $session)->assertOk();
        $this->assertSame(SponsorshipStatus::PENDING_CHECKOUT, $sponsorship->refresh()->status);

        $this->webhook('checkout.session.async_payment_failed', $session)->assertOk();
        $this->assertSame(SponsorshipStatus::PAYMENT_FAILED, $sponsorship->refresh()->status);
        $this->artisan('support:process-recurring-charges')->assertSuccessful();
        $this->assertSame(SponsorshipStatus::PAYMENT_FAILED, $sponsorship->refresh()->status);
        $this->assertDatabaseCount('donations', 0);

        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription()];
        $this->webhook('checkout.session.async_payment_succeeded', $session)->assertOk();
        $this->assertSame(SponsorshipStatus::ACTIVE, $sponsorship->refresh()->status);
        $this->assertDatabaseCount('donations', 1);
    }

    public function test_expired_checkout_cancels_only_the_pending_support(): void
    {
        $sponsorship = $this->pendingSponsorship();

        $this->webhook('checkout.session.expired', ['id' => 'cs_antigo'])->assertOk();
        $this->assertSame(SponsorshipStatus::PENDING_CHECKOUT, $sponsorship->refresh()->status);

        $this->webhook('checkout.session.expired', ['id' => 'cs_1'])->assertOk();
        $this->assertSame(SponsorshipStatus::CANCELED, $sponsorship->refresh()->status);
    }

    public static function invoiceShapes(): array
    {
        return [
            'atual' => [['parent' => ['subscription_details' => ['subscription' => 'sub_1']]]],
            'antigo' => [['parent' => null, 'subscription' => 'sub_1']],
        ];
    }

    #[DataProvider('invoiceShapes')]
    public function test_renewal_registers_the_amount_really_paid(array $shape): void
    {
        $sponsorship = $this->sponsorship();
        $invoice = $shape + ['id' => 'in_2', 'amount_paid' => 1234] + $this->invoice();
        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription(['latest_invoice' => $invoice])];

        $this->webhook('invoice.paid', $invoice)->assertOk();

        $this->assertDatabaseHas('donations', [
            'sponsorship_id' => $sponsorship->id, 'stripe_invoice_id' => 'in_2', 'amount' => 12.34,
        ]);
    }

    public function test_failed_renewal_and_later_recovery_follow_the_subscription(): void
    {
        $sponsorship = $this->sponsorship();
        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription([
            'status' => 'past_due', 'latest_invoice' => ['status' => 'open'] + $this->invoice(),
        ])];
        $this->webhook('invoice.payment_failed', $this->invoice())->assertOk();
        $this->assertSame(SponsorshipStatus::PAYMENT_FAILED, $sponsorship->refresh()->status);

        // A late failure event does not take down a support that already recovered on Stripe.
        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription()];
        $this->webhook('invoice.payment_failed', $this->invoice())->assertOk();
        $this->assertSame(SponsorshipStatus::ACTIVE, $sponsorship->refresh()->status);
    }

    public function test_pause_and_resume_act_on_stripe(): void
    {
        $sponsorship = $this->sponsorship();
        $this->actingAs($this->user, 'api');

        $this->stripe['POST subscriptions/sub_1'] = [$this->subscription()];
        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription(['pause_collection' => ['behavior' => 'void']])];
        $this->patchJson("/api/sponsorships/{$sponsorship->id}/pause")->assertOk()->assertJsonPath('result.status', 'PAUSED');
        Http::assertSent(fn (Request $request): bool => $request->method() === 'POST' && $request['pause_collection[behavior]'] === 'void');

        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription()];
        $this->patchJson("/api/sponsorships/{$sponsorship->id}/resume")
            ->assertOk()
            ->assertJsonPath('result.status', 'ACTIVE')
            ->assertJsonPath('result.paused_at', null);
        Http::assertSent(fn (Request $request): bool => $request->method() === 'POST' && $request->body() === 'pause_collection=');
    }

    public function test_cancel_ends_the_subscription_and_a_late_event_does_not_revive_it(): void
    {
        $sponsorship = $this->sponsorship();
        $this->stripe['DELETE subscriptions/sub_1'] = [$this->subscription(['status' => 'canceled'])];

        $this->cancel($sponsorship)->assertOk()->assertJsonPath('result.status', 'CANCELED');
        $this->assertSentTo('DELETE subscriptions/sub_1');

        $this->stripe['GET subscriptions/sub_1'] = [$this->subscription(['status' => 'canceled'])];
        $this->webhook('customer.subscription.updated', $this->subscription())->assertOk();
        $this->assertSame(SponsorshipStatus::CANCELED, $sponsorship->refresh()->status);
    }

    public function test_stripe_failure_keeps_the_support_unchanged(): void
    {
        $sponsorship = $this->sponsorship();

        $this->cancel($sponsorship)->assertStatus(502);
        $this->patchJson("/api/sponsorships/{$sponsorship->id}/pause")->assertStatus(502);

        $this->assertSame(SponsorshipStatus::ACTIVE, $sponsorship->refresh()->status);
    }

    public function test_cancel_accepts_a_subscription_already_canceled_on_stripe(): void
    {
        $sponsorship = $this->sponsorship();
        $this->stripe = [
            'DELETE subscriptions/sub_1' => [['error' => []], 404],
            'GET subscriptions/sub_1' => [$this->subscription(['status' => 'canceled'])],
        ];

        $this->cancel($sponsorship)->assertOk()->assertJsonPath('result.status', 'CANCELED');
    }

    public function test_cancel_during_checkout_closes_it_or_cancels_what_was_paid(): void
    {
        $sponsorship = $this->pendingSponsorship();
        $this->stripe = [
            'GET checkout/sessions/cs_1' => [['id' => 'cs_1', 'status' => 'open']],
            'POST checkout/sessions/cs_1/expire' => [['id' => 'cs_1', 'status' => 'expired']],
        ];
        $this->cancel($sponsorship)->assertOk();
        $this->assertSentTo('POST checkout/sessions/cs_1/expire');

        $sponsorship->refresh()->update(['status' => 'PENDING_CHECKOUT', 'canceled_at' => null]);
        $this->stripe = [
            'GET checkout/sessions/cs_1' => [['id' => 'cs_1', 'status' => 'complete', 'subscription' => 'sub_1']],
            'DELETE subscriptions/sub_1' => [$this->subscription(['status' => 'canceled'])],
        ];
        $this->cancel($sponsorship)->assertOk()->assertJsonPath('result.status', 'CANCELED');
        $this->assertSentTo('DELETE subscriptions/sub_1');
    }

    public function test_only_the_owner_can_cancel(): void
    {
        $sponsorship = $this->sponsorship();

        $this->actingAs(User::factory()->create(['role' => UserRole::USER]), 'api')
            ->patchJson("/api/sponsorships/{$sponsorship->id}/cancel")
            ->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_webhook_signature_rules(): void
    {
        $now = now()->timestamp;

        $this->webhook('ping', [], "t={$now},v1=errada")->assertStatus(400);
        $this->webhook('ping', [], '')->assertStatus(400);
        $this->webhook('ping', [], null, $now - 301)->assertStatus(400);
        $this->webhook('ping', [], null, $now - 200)->assertOk();
        // Secret rotation: one valid signature is enough.
        $this->webhook('ping', [], null, $now, 'v1=errada,')->assertOk();
    }

    public function test_webhook_processing_failure_asks_stripe_to_retry(): void
    {
        $this->sponsorship();

        $this->webhook('invoice.paid', $this->invoice())->assertStatus(502);
        $this->assertDatabaseCount('donations', 0);
    }

    public function test_reconcile_recovers_missed_events_and_survives_failures(): void
    {
        $broken = $this->sponsorship(['stripe_subscription_id' => 'sub_quebrada', 'target_identifier' => '999']);
        $pending = $this->pendingSponsorship();
        $this->stripe = [
            'GET checkout/sessions/cs_1' => [['id' => 'cs_1', 'status' => 'complete', 'subscription' => 'sub_1']],
            'GET subscriptions/sub_1' => [$this->subscription()],
        ];

        $this->artisan('support:process-recurring-charges')->assertSuccessful();
        $this->artisan('support:process-recurring-charges')->assertSuccessful();

        $this->assertSame(SponsorshipStatus::ACTIVE, $pending->refresh()->status);
        $this->assertSame(SponsorshipStatus::ACTIVE, $broken->refresh()->status);
        $this->assertDatabaseCount('donations', 1);
    }

    private function payload(): array
    {
        return ['organization_id' => $this->organization->id, 'monthly_amount' => 49.9];
    }

    private function checkout(): TestResponse
    {
        return $this->actingAs($this->user, 'api')->postJson('/api/sponsorships/checkout', $this->payload());
    }

    private function cancel(Sponsorship $sponsorship): TestResponse
    {
        return $this->actingAs($this->user, 'api')->patchJson("/api/sponsorships/{$sponsorship->id}/cancel");
    }

    private function sponsorship(array $overrides = []): Sponsorship
    {
        return Sponsorship::create($overrides + [
            'user_id' => $this->user->id,
            'target_type' => 'organization',
            'target_identifier' => (string) $this->organization->id,
            'gateway' => 'stripe',
            'gateway_status' => 'active',
            'stripe_subscription_id' => 'sub_1',
            'monthly_amount' => 49.90,
            'status' => 'ACTIVE',
            'started_at' => now(),
            'last_billed_at' => now(),
        ]);
    }

    private function pendingSponsorship(): Sponsorship
    {
        return $this->sponsorship([
            'gateway_status' => 'pending_checkout',
            'checkout_session_id' => 'cs_1',
            'stripe_subscription_id' => null,
            'status' => 'PENDING_CHECKOUT',
            'last_billed_at' => null,
        ]);
    }

    private function subscription(array $overrides = []): array
    {
        return $overrides + [
            'id' => 'sub_1',
            'status' => 'active',
            'customer' => 'cus_1',
            'pause_collection' => null,
            'metadata' => [],
            'items' => ['data' => [['current_period_end' => now()->addMonth()->timestamp]]],
            'latest_invoice' => $this->invoice(),
        ];
    }

    private function invoice(): array
    {
        return [
            'id' => 'in_1',
            'status' => 'paid',
            'amount_paid' => 4990,
            'parent' => ['subscription_details' => ['subscription' => 'sub_1']],
        ];
    }

    private function webhook(string $type, array $object, ?string $signature = null, ?int $timestamp = null, string $prefix = ''): TestResponse
    {
        $payload = json_encode(['id' => 'evt_1', 'type' => $type, 'data' => ['object' => $object]], JSON_THROW_ON_ERROR);
        $timestamp ??= now()->timestamp;
        $signature ??= "t={$timestamp},{$prefix}v1=".hash_hmac('sha256', "{$timestamp}.{$payload}", 'whsec_test_123');

        return $this->call('POST', '/api/webhooks/stripe', server: [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_STRIPE_SIGNATURE' => $signature,
        ], content: $payload);
    }

    private function key(Request $request): string
    {
        return $request->method().' '.str_replace('https://api.stripe.com/v1/', '', strtok($request->url(), '?'));
    }

    private function assertSentTo(string $key): void
    {
        Http::assertSent(fn (Request $request): bool => $this->key($request) === $key);
    }

    private function assertNotSent(string $key): void
    {
        Http::assertNotSent(fn (Request $request): bool => $this->key($request) === $key);
    }
}
