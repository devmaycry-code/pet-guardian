<?php

namespace App\Jobs;

use App\Models\User;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Mail;

class SendPetGuardianEmailJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [10, 60];

    public function __construct(public readonly int $userId, public readonly Mailable $mailable) {}

    /**
     * Queues without propagating failures: unavailable e-mail must not break the user's action.
     */
    public static function queueFor(User $user, Mailable $mailable): void
    {
        rescue(function () use ($user, $mailable): void {
            self::dispatch($user->id, $mailable);
        });
    }

    public function handle(): void
    {
        $user = User::query()->find($this->userId);

        if ($user) {
            Mail::to($user->email)->send($this->mailable);
        }
    }
}
