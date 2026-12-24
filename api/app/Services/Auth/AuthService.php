<?php

namespace App\Services\Auth;

use App\Enums\UserRole;
use App\Jobs\SendPetGuardianEmailJob;
use App\Mail\ChangeEmailMail;
use App\Mail\ConfirmEmailMail;
use App\Mail\EmailChangeRequestedMail;
use App\Mail\ResetPasswordMail;
use App\Mail\WelcomeMail;
use App\Models\User;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthService
{
    public function register(array $data): array
    {
        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => $data['role'] ?? UserRole::USER->value,
            'city' => $data['city'] ?? null,
            'state' => $data['state'] ?? null,
        ]);

        SendPetGuardianEmailJob::queueFor($user, new ConfirmEmailMail($user));

        return $this->tokenPayload(Auth::guard('api')->login($user));
    }

    public function resendConfirmation(User $user): void
    {
        if (! $user->hasVerifiedEmail()) {
            SendPetGuardianEmailJob::queueFor($user, new ConfirmEmailMail($user));
        }
    }

    /** The conditional update keeps repeated or simultaneous clicks from sending the welcome twice. */
    public function confirmEmail(User $user): void
    {
        $confirmed = User::query()->whereKey($user->id)->whereNull('email_verified_at')->update(['email_verified_at' => now()]);

        if ($confirmed) {
            SendPetGuardianEmailJob::queueFor($user, new WelcomeMail($user));
        }
    }

    public function sendPasswordReset(string $email): void
    {
        Password::sendResetLink(['email' => $email], function (User $user, string $token): void {
            SendPetGuardianEmailJob::queueFor($user, new ResetPasswordMail($user->email, $token));
        });
    }

    /** @param array{email: string, token: string, password: string} $data */
    public function resetPassword(array $data): bool
    {
        return Password::reset($data, function (User $user, string $password): void {
            // A third-party Google address may have changed owners before confirmation.
            if (! $user->hasVerifiedEmail()) {
                $user->google_sub = null;
            }
            $this->setPassword($user, $password);
            // Opening the link proves the person reads this address.
            $this->confirmEmail($user);
        }) === Password::PASSWORD_RESET;
    }

    /** Ends every session and starts a new one for whoever made the change. */
    public function changePassword(User $user, string $password): array
    {
        $this->setPassword($user, $password);

        return $this->tokenPayload(Auth::guard('api')->login($user));
    }

    /** The address only changes when the link sent to it is opened. */
    public function requestEmailChange(User $user, string $email): void
    {
        SendPetGuardianEmailJob::queueFor($user, new ChangeEmailMail($user, $email), $email);

        // An address that was never confirmed may belong to somebody else.
        if ($user->hasVerifiedEmail()) {
            SendPetGuardianEmailJob::queueFor($user, new EmailChangeRequestedMail, $user->email);
        }
    }

    public function changeEmail(User $user, string $email): void
    {
        $firstConfirmation = ! $user->hasVerifiedEmail();

        try {
            DB::transaction(function () use ($user, $email): void {
                Password::deleteToken($user);
                $user->forceFill(['email' => $email, 'email_verified_at' => now(), 'google_sub' => null])->save();
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['email' => [__('validation.custom.email.unique')]]);
        }

        if ($firstConfirmation) {
            SendPetGuardianEmailJob::queueFor($user, new WelcomeMail($user));
        }
    }

    public function login(array $credentials): array
    {
        $token = Auth::guard('api')->attempt($credentials);

        if (! $token) {
            throw ValidationException::withMessages([
                'email' => ['E-mail ou senha incorretos.'],
            ]);
        }

        return $this->tokenPayload($token);
    }

    public function loginWithGoogle(array $identity, string $role, ?string $password): array
    {
        try {
            $user = DB::transaction(function () use ($identity, $role, $password): User {
                $user = User::where('google_sub', $identity['sub'])->lockForUpdate()->first()
                    ?? $this->linkGoogleAccount($identity, $role, $password);
                GoogleIdentity::consume($identity['nonce']);

                return $user;
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['credential' => 'A conta mudou durante o login. Tente novamente.']);
        }

        if ($user->wasRecentlyCreated) {
            SendPetGuardianEmailJob::queueFor($user, $user->hasVerifiedEmail() ? new WelcomeMail($user) : new ConfirmEmailMail($user));
        }

        return $this->tokenPayload(Auth::guard('api')->login($user));
    }

    private function linkGoogleAccount(array $identity, string $role, ?string $password): User
    {
        $user = User::where('email', $identity['email'])->lockForUpdate()->first();
        if (! $user) {
            $user = new User([
                'name' => $identity['name'],
                'email' => $identity['email'],
                'password' => Str::random(64),
                'role' => $role,
            ]);
            $user->email_verified_at = $identity['authoritative'] ? now() : null;
        } elseif ($user->google_sub !== null) {
            throw ValidationException::withMessages(['credential' => 'Este e-mail já está vinculado a outra conta Google.']);
        } elseif (! $user->hasVerifiedEmail()) {
            throw ValidationException::withMessages(['credential' => 'Confirme o e-mail da conta do PetGuardian antes de vincular o Google.']);
        } elseif ($password === null || ! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages(['password' => $password === null ? 'Confirme sua senha do PetGuardian para vincular o Google.' : 'Senha incorreta.']);
        }

        $user->google_sub = $identity['sub'];
        $user->save();

        return $user;
    }

    public function refresh(): array
    {
        $guard = Auth::guard('api');
        $guard->setToken($guard->refresh());

        // The new token keeps the session version, so an ended session stops here.
        if (! $guard->user()) {
            throw new AuthenticationException;
        }

        return $this->tokenPayload($guard->getToken()->get());
    }

    public function logout(): void
    {
        Auth::guard('api')->logout();
    }

    private function setPassword(User $user, string $password): void
    {
        Password::deleteToken($user);
        $user->forceFill(['password' => $password, 'session_version' => $user->session_version + 1])->save();
    }

    private function tokenPayload(string $token): array
    {
        return [
            'access_token' => $token,
            'token_type' => 'bearer',
            'expires_in' => Auth::guard('api')->factory()->getTTL() * 60,
            'refresh_ttl' => config('jwt.refresh_ttl') * 60,
            'user' => Auth::guard('api')->user(),
        ];
    }
}
