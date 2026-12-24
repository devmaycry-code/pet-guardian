<?php

namespace App\Auth;

use Tymon\JWTAuth\JWTGuard;

/** Tokens stop working once the account ends its sessions, e.g. after a password change. */
class SessionGuard extends JWTGuard
{
    public function user()
    {
        if ($this->user === null && ($user = parent::user()) !== null
            // Tokens issued before the version existed carry none and count as version 0.
            && (int) $this->jwt->payload()->get('session') !== (int) $user->session_version) {
            $this->user = null;
        }

        return $this->user;
    }
}
