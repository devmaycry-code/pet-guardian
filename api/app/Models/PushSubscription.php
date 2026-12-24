<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A browser that shows notifications even when the site is closed. */
class PushSubscription extends Model
{
    protected $fillable = ['user_id', 'endpoint', 'endpoint_hash', 'public_key', 'auth_token', 'session_version'];

    public static function hashOf(string $endpoint): string
    {
        return hash('sha256', $endpoint);
    }
}
