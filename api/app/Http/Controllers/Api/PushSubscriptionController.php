<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Rules\PushEndpoint;
use App\Services\Notification\PushService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PushSubscriptionController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly PushService $push) {}

    public function update(Request $request): JsonResponse
    {
        abort_if(PushService::publicKey() === null, 404);

        $data = $request->validate([
            'endpoint' => ['required', 'string', 'max:1000', new PushEndpoint],
            'keys.p256dh' => ['required', 'string', 'regex:/^B[\w-]{86}$/D'],
            'keys.auth' => ['required', 'string', 'regex:/^[\w-]{22}$/D'],
        ]);
        $this->push->subscribe($request->user('api'), $data['endpoint'], $data['keys']['p256dh'], $data['keys']['auth']);

        return $this->success(null, 200, 'Este aparelho vai receber avisos');
    }

    public function destroy(Request $request): JsonResponse
    {
        $data = $request->validate(['endpoint' => ['required', 'string', 'max:1000']]);
        $this->push->unsubscribe($request->user('api'), $data['endpoint']);

        return $this->success(null, 200, 'Este aparelho não vai mais receber avisos');
    }
}
