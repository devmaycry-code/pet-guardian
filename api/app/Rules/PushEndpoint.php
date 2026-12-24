<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** The server sends requests to this address, so only the push services of the browsers are accepted. */
class PushEndpoint implements ValidationRule
{
    private const HOSTS = 'fcm\.googleapis\.com|(?:[a-z0-9-]+\.)*(?:push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        // Nothing but the host before the first slash: no user, password or port.
        if (! is_string($value) || ! preg_match('#^https://(?:'.self::HOSTS.')/[^\s\\\\]+$#D', $value)) {
            $fail('Este navegador usa um serviço de avisos que não reconhecemos.');
        }
    }
}
