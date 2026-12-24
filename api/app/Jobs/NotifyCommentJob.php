<?php

namespace App\Jobs;

use App\Models\TimelineComment;
use App\Services\Notification\NotificationService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class NotifyCommentJob implements ShouldQueue
{
    use Queueable;

    public bool $deleteWhenMissingModels = true;

    public function __construct(public readonly TimelineComment $comment) {}

    /** Queues without propagating queue failures: the record behind the event is already saved. */
    public static function queueFor(TimelineComment $comment): void
    {
        rescue(function () use ($comment): void {
            self::dispatch($comment);
        });
    }

    public function handle(NotificationService $notifications): void
    {
        $notifications->commented($this->comment);
    }
}
