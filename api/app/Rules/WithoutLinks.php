<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** Fundraisers go in the update itself, where the site is checked; a link in a comment would bypass that. */
class WithoutLinks implements ValidationRule
{
    /** Endings that are also Portuguese words or names only count as a link when a path follows. */
    private const LINK = '~https?:|www\.|[\p{L}\d-]\.(?:com|net|org|br|ly|xyz|shop|store|online)(?![\p{L}\d])|[\p{L}\d-]\.[a-z]{2,}/\S~iu';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && preg_match(self::LINK, $value)) {
            $fail('Links não são aceitos nos comentários. Se não for um link, deixe um espaço depois do ponto.');
        }
    }
}
