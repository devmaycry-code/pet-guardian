<?php

use App\Models\Notification;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('support:process-recurring-charges')
    ->hourly()
    ->withoutOverlapping()
    ->when(fn (): bool => (bool) config('services.payments.enabled'));
Schedule::command('trust:recalculate')->daily();
Schedule::command('model:prune', ['--model' => [Notification::class]])->daily();
