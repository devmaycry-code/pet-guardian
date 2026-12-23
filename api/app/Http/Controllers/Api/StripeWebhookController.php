<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Payments\StripeGatewayService;
use App\Services\Sponsorship\SponsorshipService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;

class StripeWebhookController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly StripeGatewayService $stripeGatewayService,
        private readonly SponsorshipService $sponsorshipService,
    ) {}

    /**
     * Falhas no processamento sobem como erro 5xx de proposito: assim o Stripe reenvia o evento.
     */
    public function handle(Request $request): JsonResponse
    {
        try {
            $event = $this->stripeGatewayService->verifyWebhookSignature(
                $request->getContent(),
                $request->header('Stripe-Signature')
            );
        } catch (InvalidArgumentException $exception) {
            return $this->problem('Invalid webhook', 400, $exception->getMessage());
        }

        $this->sponsorshipService->handleStripeEvent($event['type'] ?? '', $event['data']['object'] ?? []);

        return $this->success(['handled' => true]);
    }
}
