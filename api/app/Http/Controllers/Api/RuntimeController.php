<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Notification\PushService;
use App\Services\Payments\PaymentSimulation;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class RuntimeController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        return $this->success([
            'environment' => app()->environment(),
            'legal' => config('app.legal'),
            'payments_enabled' => (bool) config('services.payments.enabled'),
            'payment_simulation_enabled' => PaymentSimulation::enabled(),
            'push_public_key' => PushService::publicKey(),
            'stripe_test_mode' => $this->stripeTestMode(),
        ]);
    }

    private function stripeTestMode(): bool
    {
        $secret = (string) config('services.stripe.secret', '');

        return Str::startsWith($secret, ['sk_test_', 'rk_test_']);
    }
}
