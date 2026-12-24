<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Resources\UserResource;
use App\Services\Auth\AuthService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class PasswordController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuthService $authService) {}

    /** Answers the same whether or not the account exists. */
    public function forgot(ForgotPasswordRequest $request): JsonResponse
    {
        $this->authService->sendPasswordReset($request->validated('email'));

        return $this->success(null, 200, 'Se houver uma conta com este e-mail, enviamos um link');
    }

    public function reset(ResetPasswordRequest $request): JsonResponse
    {
        abort_unless($this->authService->resetPassword($request->validated()), 403, 'Este link venceu ou não é válido. Peça outro.');

        return $this->success(null, 200, 'Senha alterada');
    }

    public function update(ChangePasswordRequest $request): JsonResponse
    {
        $payload = $this->authService->changePassword($request->user('api'), $request->validated('password'));
        $payload['user'] = new UserResource($payload['user']);

        return $this->success($payload, 200, 'Senha alterada');
    }
}
