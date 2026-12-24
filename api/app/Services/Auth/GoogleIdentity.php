<?php

namespace App\Services\Auth;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Lcobucci\JWT\Encoding\JoseEncoder;
use Lcobucci\JWT\Exception as JwtException;
use Lcobucci\JWT\Signer\Key\InMemory;
use Lcobucci\JWT\Signer\Rsa\Sha256;
use Lcobucci\JWT\Token\Parser;
use Lcobucci\JWT\Validation\Constraint\SignedWith;

class GoogleIdentity
{
    public function options(): ?array
    {
        $clientId = config('services.google.client_id');
        if (! $clientId) {
            return null;
        }

        // A shared OAuth client also issues tokens for other apps.
        $nonce = Str::random(40);
        Cache::put("google:nonce:$nonce", true, now()->addMinutes(30));

        return ['client_id' => $clientId, 'nonce' => $nonce];
    }

    /** @return array{sub: string, email: string, name: string, authoritative: bool, nonce: string} */
    public function verify(string $credential): array
    {
        $clientId = config('services.google.client_id');
        abort_unless($clientId, 503);

        try {
            $token = (new Parser(new JoseEncoder))->parse($credential);
            $kid = $token->headers()->get('kid');
            $certificate = is_string($kid) ? ($this->certificates()[$kid] ?? null) : null;
            if (! is_string($certificate) || $certificate === '') {
                $this->invalid();
            }
            (new SignedWith(new Sha256, InMemory::plainText($certificate)))->assert($token);
        } catch (JwtException) {
            $this->invalid();
        }

        $claims = $token->claims();
        $sub = $claims->get('sub');
        $email = $claims->get('email');
        $nonce = $claims->get('nonce');
        $now = now();
        if (! $token->hasBeenIssuedBy('https://accounts.google.com', 'accounts.google.com')
            || $claims->get('aud') !== [$clientId]
            || ($claims->has('azp') && $claims->get('azp') !== $clientId)
            || ! $claims->has('exp') || $token->isExpired($now)
            || ! $claims->has('iat') || ! $token->hasBeenIssuedBefore($now)
            || ! $token->isMinimumTimeBefore($now)
            || ! is_string($sub) || trim($sub) === '' || strlen($sub) > 255
            || $claims->get('email_verified') !== true
            || ! is_string($email) || strlen($email) > 160 || ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || ! is_string($nonce) || strlen($nonce) !== 40 || ! Cache::has("google:nonce:$nonce")) {
            $this->invalid();
        }

        $email = Str::lower($email);
        $name = $claims->get('name');

        return [
            'sub' => $sub,
            'email' => $email,
            'name' => is_string($name) && trim($name) !== '' ? Str::substr(trim($name), 0, 120) : Str::before($email, '@'),
            // For third-party addresses Google may have verified ownership only at signup.
            'authoritative' => str_ends_with($email, '@gmail.com') || filled($claims->get('hd')),
            'nonce' => $nonce,
        ];
    }

    /** Only consume after any required password check. */
    public static function consume(string $nonce): void
    {
        $used = Cache::lock("google:lock:$nonce", 5)->get(fn () => Cache::pull("google:nonce:$nonce"));
        if (! $used) {
            self::invalid();
        }
    }

    private function certificates(): array
    {
        $cached = Cache::get('google:certificates');
        if ($cached) {
            return $cached;
        }

        try {
            $response = Http::timeout(5)->get('https://www.googleapis.com/oauth2/v1/certs');
        } catch (ConnectionException) {
            abort(503);
        }

        $certificates = $response->json();
        abort_unless($response->successful() && is_array($certificates) && $certificates, 503);
        if (preg_match('/max-age=(\d+)/', $response->header('Cache-Control'), $matches)) {
            $ttl = (int) $matches[1] - (int) $response->header('Age');
            if ($ttl > 0) {
                Cache::put('google:certificates', $certificates, $ttl);
            }
        }

        return $certificates;
    }

    private static function invalid(): never
    {
        throw ValidationException::withMessages(['credential' => 'Credencial do Google inválida ou vencida. Tente novamente.']);
    }
}
