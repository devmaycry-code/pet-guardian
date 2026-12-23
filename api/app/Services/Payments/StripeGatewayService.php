<?php

namespace App\Services\Payments;

use App\Exceptions\PaymentGatewayException;
use App\Models\Sponsorship;
use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;

class StripeGatewayService
{
    private const API_VERSION = '2026-12-16.endive';

    private const INTEGRATION_IDENTIFIER = 'petguardian_support_qmzkvtha';

    private const WEBHOOK_TOLERANCE_SECONDS = 300;

    public function hasSecret(): bool
    {
        return filled(config('services.stripe.secret'));
    }

    public function checkoutConfigured(): bool
    {
        return $this->hasSecret()
            && filled(config('services.stripe.checkout_success_url'))
            && filled(config('services.stripe.checkout_cancel_url'));
    }

    public function createCheckoutSession(Sponsorship $sponsorship, User $user): array
    {
        $sponsorship->loadMissing(['pet', 'organization']);

        return $this->call('post', 'checkout/sessions', [
            'mode' => 'subscription',
            'integration_identifier' => self::INTEGRATION_IDENTIFIER,
            'customer_email' => $user->email,
            'success_url' => config('services.stripe.checkout_success_url'),
            'cancel_url' => config('services.stripe.checkout_cancel_url'),
            'client_reference_id' => (string) $sponsorship->id,
            'line_items[0][quantity]' => 1,
            'line_items[0][price_data][currency]' => config('services.stripe.currency', 'brl'),
            'line_items[0][price_data][unit_amount]' => (int) round(((float) $sponsorship->monthly_amount) * 100),
            'line_items[0][price_data][product_data][name]' => $this->buildProductName($sponsorship),
            'line_items[0][price_data][recurring][interval]' => 'month',
            'metadata[sponsorship_id]' => (string) $sponsorship->id,
            'subscription_data[metadata][sponsorship_id]' => (string) $sponsorship->id,
        ]);
    }

    public function retrieveCheckoutSession(string $sessionId): array
    {
        return $this->call('get', "checkout/sessions/{$sessionId}");
    }

    public function expireCheckoutSession(string $sessionId): array
    {
        return $this->call('post', "checkout/sessions/{$sessionId}/expire");
    }

    public function retrieveSubscription(string $subscriptionId): array
    {
        return $this->call('get', "subscriptions/{$subscriptionId}", ['expand[0]' => 'latest_invoice']);
    }

    /**
     * Canceling an already canceled subscription is not an error: the final state is the desired one.
     */
    public function cancelSubscription(string $subscriptionId): array
    {
        try {
            return $this->call('delete', "subscriptions/{$subscriptionId}");
        } catch (PaymentGatewayException $exception) {
            $subscription = $this->retrieveSubscription($subscriptionId);

            if (($subscription['status'] ?? null) === 'canceled') {
                return $subscription;
            }

            throw $exception;
        }
    }

    public function pauseSubscription(string $subscriptionId): void
    {
        $this->call('post', "subscriptions/{$subscriptionId}", ['pause_collection[behavior]' => 'void']);
    }

    public function resumeSubscription(string $subscriptionId): void
    {
        $this->call('post', "subscriptions/{$subscriptionId}", ['pause_collection' => '']);
    }

    public function verifyWebhookSignature(string $payload, ?string $signatureHeader): array
    {
        $secret = (string) config('services.stripe.webhook_secret');

        if (! $this->hasSecret() || $secret === '') {
            throw PaymentGatewayException::notConfigured();
        }

        $timestamp = null;
        $signatures = [];

        foreach (explode(',', (string) $signatureHeader) as $part) {
            [$key, $value] = array_pad(explode('=', trim($part), 2), 2, '');

            if ($key === 't') {
                $timestamp = $value;
            } elseif ($key === 'v1') {
                $signatures[] = $value;
            }
        }

        if ($timestamp === null || ! ctype_digit($timestamp) || $signatures === []) {
            throw new InvalidArgumentException('Cabeçalho de assinatura do Stripe inválido.');
        }

        $expected = hash_hmac('sha256', $timestamp.'.'.$payload, $secret);

        // While the secret is being rotated, Stripe sends one v1 signature per active secret.
        if (! collect($signatures)->contains(fn (string $signature): bool => hash_equals($expected, $signature))) {
            throw new InvalidArgumentException('Assinatura do Stripe inválida.');
        }

        if (abs(now()->timestamp - (int) $timestamp) > self::WEBHOOK_TOLERANCE_SECONDS) {
            throw new InvalidArgumentException('Assinatura do Stripe fora do prazo aceito.');
        }

        $decoded = json_decode($payload, true);

        if (! is_array($decoded)) {
            throw new InvalidArgumentException('Conteúdo da notificação do Stripe inválido.');
        }

        return $decoded;
    }

    /**
     * @param  'get'|'post'|'delete'  $method
     */
    private function call(string $method, string $path, array $data = []): array
    {
        if (! $this->hasSecret()) {
            throw PaymentGatewayException::notConfigured();
        }

        try {
            $response = $this->request()->{$method}("https://api.stripe.com/v1/{$path}", $data)->throw()->json();
        } catch (ConnectionException|RequestException $exception) {
            throw PaymentGatewayException::failed($exception);
        }

        return is_array($response) ? $response : throw PaymentGatewayException::failed();
    }

    private function request(): PendingRequest
    {
        return Http::withToken((string) config('services.stripe.secret'))
            ->withHeaders(['Stripe-Version' => self::API_VERSION])
            ->timeout(15)
            ->asForm()
            ->acceptJson();
    }

    private function buildProductName(Sponsorship $sponsorship): string
    {
        $target = $sponsorship->target_type === 'organization' ? $sponsorship->organization : $sponsorship->pet;

        return sprintf('Apoio recorrente para %s', $target?->name ?? '#'.$sponsorship->target_identifier);
    }
}
