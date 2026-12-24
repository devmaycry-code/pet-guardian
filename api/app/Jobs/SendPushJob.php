<?php

namespace App\Jobs;

use App\Models\Notification;
use App\Services\Notification\PushService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class SendPushJob implements ShouldQueue
{
    use Queueable;

    /** Time for who has the page open to see it there first. */
    public const DELAY_SECONDS = 15;

    /** Trying again would repeat it on the devices that already received it. */
    public int $tries = 1;

    public bool $deleteWhenMissingModels = true;

    public function __construct(public readonly Notification $notification) {}

    /** Queues without propagating queue failures: the notification is already in the site. */
    public static function queueFor(Notification $notification): void
    {
        rescue(function () use ($notification): void {
            self::dispatch($notification)->delay(self::DELAY_SECONDS);
        });
    }

    public function handle(PushService $push): void
    {
        $push->send($this->notification);
    }
}
