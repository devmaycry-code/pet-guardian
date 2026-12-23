<?php

namespace App\Jobs;

use App\Enums\PetLetterEvent;
use App\Mail\PetLetterMail;
use App\Models\Pet;
use App\Models\User;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class GeneratePetLetterJob implements ShouldQueue
{
    use Queueable;

    public function __construct(public readonly Pet $pet, public readonly PetLetterEvent $event) {}

    /**
     * Queues without propagating queue failures: the record behind the event is already saved.
     */
    public static function queueFor(Pet $pet, ?PetLetterEvent $event): void
    {
        if ($event) {
            rescue(function () use ($pet, $event): void {
                self::dispatch($pet, $event);
            });
        }
    }

    public function handle(): void
    {
        $letter = $this->pet->letters()->create([
            'title' => $this->event->title(),
            'content' => $this->event->content($this->pet->name),
            'generated_by_ai' => false,
        ]);

        $this->pet->followers()->eachById(function (User $follower) use ($letter): void {
            SendPetGuardianEmailJob::queueFor($follower, new PetLetterMail($this->pet, $letter));
        }, 100, 'users.id', 'id');
    }
}
