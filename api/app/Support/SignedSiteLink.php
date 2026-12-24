<?php

namespace App\Support;

use Illuminate\Support\Facades\URL;

/** Link to a site page that forwards its values to a signed API route. */
class SignedSiteLink
{
    /** @param array<string, int|string> $values */
    public static function to(string $page, string $route, array $values): string
    {
        $signed = URL::temporarySignedRoute($route, now()->addDay(), $values, absolute: false);
        parse_str((string) parse_url($signed, PHP_URL_QUERY), $query);

        return config('app.frontend_url').$page.'?'.http_build_query($values + $query);
    }
}
