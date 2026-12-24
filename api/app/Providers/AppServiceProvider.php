<?php

namespace App\Providers;

use App\Auth\SessionGuard;
use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Mail\Markdown;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // User text (e.g. a pet's name) must not become links in e-mails.
        Markdown::withSecuredEncoding();

        Auth::extend('jwt-session', function ($app, string $name, array $config): SessionGuard {
            $guard = new SessionGuard($app['tymon.jwt'], Auth::createUserProvider($config['provider']), $app['request']);
            $app->refresh('request', $guard, 'setRequest');

            return $guard;
        });

        Gate::define('admin', fn (User $user): bool => $user->role === UserRole::ADMIN);

        RateLimiter::for('auth', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        // Organizations may register many pets at once; common accounts only have their own.
        RateLimiter::for('new-pets', fn (Request $request) => $request->user('api')?->role === UserRole::USER
            ? Limit::perHour(10)->by($request->user('api')->id)
            : Limit::none());

        RateLimiter::for('confirm-email', fn (Request $request) => [
            Limit::perMinute(1)->by('minute:'.$request->user('api')?->id),
            Limit::perHour(5)->by('hour:'.$request->user('api')?->id),
        ]);

        // Counted by address, not by account, so the limit does not tell which accounts exist.
        RateLimiter::for('forgot-password', function (Request $request) {
            $email = sha1(Str::lower((string) json_encode($request->input('email'))));

            return [Limit::perMinute(1)->by("minute:$email"), Limit::perHour(5)->by("hour:$email")];
        });

        // Shared by the changes that ask for the current password, to stop guessing.
        RateLimiter::for('account', fn (Request $request) => [
            Limit::perMinute(5)->by('minute:'.$request->user('api')?->id),
            Limit::perHour(20)->by('hour:'.$request->user('api')?->id),
        ]);

        RateLimiter::for('comments', fn (Request $request) => [
            Limit::perMinute(5)->by('minute:'.$request->user('api')?->id),
            Limit::perHour(60)->by('hour:'.$request->user('api')?->id),
        ]);

        RateLimiter::for('messages', fn (Request $request) => [
            Limit::perMinute(20)->by('minute:'.$request->user('api')?->id),
            Limit::perHour(200)->by('hour:'.$request->user('api')?->id),
        ]);

        // Each offer sends an e-mail to somebody else.
        RateLimiter::for('help-offers', fn (Request $request) => Limit::perDay(20)->by($request->user('api')?->id ?: $request->ip()));
    }
}
