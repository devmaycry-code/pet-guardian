<?php

use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Tymon\JWTAuth\Exceptions\JWTException;
use Tymon\JWTAuth\Exceptions\TokenExpiredException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        //
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (ValidationException $exception) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Dados inválidos',
                'status' => 422,
                'detail' => 'Confira os campos informados.',
                'errors' => $exception->errors(),
            ], 422);
        });

        $exceptions->render(function (AuthenticationException $exception) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Não autenticado',
                'status' => 401,
                'detail' => 'Token ausente, inválido ou expirado.',
                'errors' => (object) ['code' => 'token_expired'],
            ], 401);
        });

        $exceptions->render(function (TokenExpiredException $exception) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Sessão expirada',
                'status' => 401,
                'detail' => 'Token expirado. Use /api/auth/refresh dentro da janela de refresh.',
                'errors' => (object) ['code' => 'token_expired'],
            ], 401);
        });

        $exceptions->render(function (JWTException $exception) {
            return response()->json([
                'type' => 'about:blank',
                'title' => 'Sessão inválida',
                'status' => 401,
                'detail' => 'Token ausente, inválido ou fora da janela de refresh.',
                'errors' => (object) ['code' => 'invalid_token'],
            ], 401);
        });

        $exceptions->render(function (HttpExceptionInterface $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            $status = $exception->getStatusCode();
            [$title, $detail] = match ($status) {
                403 => ['Acesso negado', 'Você não tem permissão para executar esta ação.'],
                404 => ['Não encontrado', 'Não encontramos o que você procura.'],
                405 => ['Método não permitido', 'Este endereço não aceita esse tipo de requisição.'],
                413 => ['Arquivo muito grande', 'O envio passou do tamanho permitido.'],
                429 => ['Muitas tentativas', 'Aguarde um pouco e tente de novo.'],
                default => ['Erro', 'Não foi possível concluir a requisição.'],
            };

            // Only abort() uses HttpException itself; framework subclasses carry English messages.
            if ($exception::class === HttpException::class && $exception->getMessage() !== '') {
                $detail = __($exception->getMessage());
            }

            return response()->json([
                'type' => 'about:blank',
                'title' => $title,
                'status' => $status,
                'detail' => $detail,
                'errors' => (object) [],
            ], $status, $exception->getHeaders());
        });

        // With debug on, Laravel's own response shows the trace.
        $exceptions->render(function (Throwable $exception, Request $request) {
            if (! $request->is('api/*') || config('app.debug') || $exception instanceof HttpResponseException) {
                return null;
            }

            return response()->json([
                'type' => 'about:blank',
                'title' => 'Erro interno',
                'status' => 500,
                'detail' => 'Algo deu errado do nosso lado. Tente de novo em instantes.',
                'errors' => (object) [],
            ], 500);
        });
    })->create();
