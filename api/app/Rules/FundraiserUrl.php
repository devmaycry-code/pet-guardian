<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class FundraiserUrl implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || self::siteName($value) === null) {
            $sites = implode(', ', array_unique(config('fundraisers.sites')));

            $fail("Cole o endereço completo da vaquinha, começando com https://. Sites aceitos: {$sites}.");
        }
    }

    /**
     * Name of the known site the campaign belongs to, or null when the address is not accepted.
     * The pattern allows nothing but the host before the first slash: no user, password, port or backslash.
     */
    public static function siteName(string $url): ?string
    {
        if (! preg_match('#^https://(?:www\.)?([a-z0-9.-]+)/+[^\s/?\#\\\\][^\s\\\\]*$#iD', $url, $parts)) {
            return null;
        }

        return config('fundraisers.sites')[strtolower($parts[1])] ?? null;
    }
}
