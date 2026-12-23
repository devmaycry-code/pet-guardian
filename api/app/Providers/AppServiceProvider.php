<?php

namespace App\Providers;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Mail\Markdown;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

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

        // Each offer sends an e-mail to somebody else.
        RateLimiter::for('help-offers', fn (Request $request) => Limit::perDay(20)->by($request->user('api')?->id ?: $request->ip()));
    }
}
