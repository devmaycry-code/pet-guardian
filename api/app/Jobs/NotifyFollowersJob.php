<?php

namespace App\Jobs;

use App\Models\TimelinePost;
use App\Services\Notification\NotificationService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class NotifyFollowersJob implements ShouldQueue
{
    use Queueable;

    public bool $deleteWhenMissingModels = true;

    public function __construct(public readonly TimelinePost $post) {}

    /** Queues without propagating queue failures: the record behind the event is already saved. */
    public static function queueFor(TimelinePost $post): void
    {
        rescue(function () use ($post): void {
            self::dispatch($post);
        });
    }

    public function handle(NotificationService $notifications): void
    {
        $notifications->published($this->post);
    }
}
