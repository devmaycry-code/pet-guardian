<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\DeleteAccountRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Services\Auth\AuthService;
use App\Services\Auth\DeleteAccountService;
use App\Services\Auth\GoogleIdentity;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuthService $authService) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $payload = $this->authService->register($request->validated());
        $payload['user'] = new UserResource($payload['user']);

        return $this->success($payload, 201, 'Conta criada');
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $payload = $this->authService->login($request->validated());
        $payload['user'] = new UserResource($payload['user']);

        return $this->success($payload);
    }

    public function googleOptions(GoogleIdentity $google): JsonResponse
    {
        return $this->success($google->options())->header('Cache-Control', 'no-store');
    }

    public function google(Request $request, GoogleIdentity $google): JsonResponse
    {
        $data = $request->validate([
            'credential' => ['required', 'string', 'max:10000'],
            'role' => ['sometimes', Rule::enum(UserRole::class)->only(UserRole::REGISTRATION_ROLES)],
            'password' => ['sometimes', 'required', 'string'],
        ]);

        $identity = $google->verify($data['credential']);
        $payload = $this->authService->loginWithGoogle($identity, $data['role'] ?? UserRole::USER->value, $data['password'] ?? null);
        $payload['user'] = new UserResource($payload['user']);

        return $this->success($payload);
    }

    public function me(Request $request): JsonResponse
    {
        return $this->success(new UserResource($request->user('api')));
    }

    public function refresh(): JsonResponse
    {
        $payload = $this->authService->refresh();
        $payload['user'] = new UserResource($payload['user']);

        return $this->success($payload, 200, 'Sessão renovada');
    }

    /** The session ends by itself: its account no longer exists. */
    public function destroy(DeleteAccountRequest $request, DeleteAccountService $service): JsonResponse
    {
        $service->delete($request->user('api'));

        return $this->success(null, 200, 'Conta excluída');
    }

    public function logout(): JsonResponse
    {
        $this->authService->logout();

        return $this->success(null, 200, 'Você saiu da conta');
    }
}
