<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Publishing and contacting people require an address its owner can answer from. */
class EnsureEmailConfirmed
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless($request->user('api')?->hasVerifiedEmail(), 403, 'Confirme seu e-mail para continuar.');

        return $next($request);
    }
}
