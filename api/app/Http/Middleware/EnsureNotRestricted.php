<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The team can stop an account from talking to others; the rest of it keeps working. */
class EnsureNotRestricted
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_if($request->user('api')?->restricted_at !== null, 403, 'A equipe suspendeu seus comentários e conversas por causa de uma denúncia.');

        return $next($request);
    }
}
