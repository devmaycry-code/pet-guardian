<?php

namespace App\Jobs;

use App\Models\User;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Mail;

/** Encrypted because some messages carry links that open an account. */
class SendPetGuardianEmailJob implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [10, 60];

    public function __construct(public readonly int $userId, public readonly Mailable $mailable, public readonly ?string $address = null) {}

    /**
     * Sends to the account's address unless another one is given.
     * Queues without propagating failures: unavailable e-mail must not break the user's action.
     */
    public static function queueFor(User $user, Mailable $mailable, ?string $address = null): void
    {
        rescue(function () use ($user, $mailable, $address): void {
            self::dispatch($user->id, $mailable, $address);
        });
    }

    public function handle(): void
    {
        $user = User::query()->find($this->userId);

        if ($user) {
            Mail::to($this->address ?? $user->email)->send($this->mailable);
        }
    }
}
