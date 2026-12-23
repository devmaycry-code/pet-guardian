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
     * Processing failures surface as 5xx on purpose, so Stripe sends the event again.
     */
    public function handle(Request $request): JsonResponse
    {
        try {
            $event = $this->stripeGatewayService->verifyWebhookSignature(
                $request->getContent(),
                $request->header('Stripe-Signature')
            );
        } catch (InvalidArgumentException $exception) {
            return $this->problem('Notificação inválida', 400, $exception->getMessage());
        }

        $this->sponsorshipService->handleStripeEvent($event['type'] ?? '', $event['data']['object'] ?? []);

        return $this->success(['handled' => true]);
    }
}
