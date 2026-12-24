<?php

namespace App\Services\Pet;

use App\Jobs\SendPetGuardianEmailJob;
use App\Mail\HelpOfferMail;
use App\Models\HelpRequest;
use App\Models\Pet;
use App\Models\User;
use App\Services\Notification\NotificationService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;

class HelpService
{
    public function __construct(private readonly NotificationService $notifications) {}

    public function open(Pet $pet, array $data): HelpRequest
    {
        try {
            return $pet->helpRequests()->create($data);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['type' => 'Este pet já tem um pedido de ajuda aberto. Encerre o atual para abrir outro.']);
        }
    }

    public function close(Pet $pet): void
    {
        $pet->openHelpRequest()->update(['closed_at' => now()]);
    }

    /**
     * Sends the offer to the pet's caretaker, who answers the helper by e-mail.
     */
    public function offer(Pet $pet, User $helper, string $message): void
    {
        $request = $pet->hidden_at ? null : $pet->openHelpRequest;

        if (! $request) {
            throw ValidationException::withMessages(['message' => 'Este pedido de ajuda já foi encerrado.']);
        }

        if ($pet->isManagedBy($helper)) {
            throw ValidationException::withMessages(['message' => 'Você já cuida deste pet.']);
        }

        try {
            $offer = $request->offers()->create(['user_id' => $helper->id, 'message' => $message]);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['message' => 'Você já ofereceu ajuda neste pedido.']);
        }

        if ($caretaker = $pet->caretaker()) {
            SendPetGuardianEmailJob::queueFor($caretaker, new HelpOfferMail($offer));
        }
        $this->notifications->helpOffered($pet, $offer);
    }
}
