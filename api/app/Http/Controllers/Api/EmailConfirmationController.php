<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Auth\AuthService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmailConfirmationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuthService $authService) {}

    public function verify(Request $request, string $id, string $hash): JsonResponse
    {
        $user = $request->hasValidRelativeSignature() ? User::query()->find($id) : null;

        // The hash ties the link to the address it was sent to.
        abort_unless($user && hash_equals(sha1($user->email), $hash), 403, 'Este link venceu ou não é válido. Entre no site e peça outro.');

        $this->authService->confirmEmail($user);

        return $this->success(null, 200, 'E-mail confirmado');
    }

    public function resend(Request $request): JsonResponse
    {
        $this->authService->resendConfirmation($request->user('api'));

        return $this->success(null, 200, 'Enviamos um novo link');
    }
}
