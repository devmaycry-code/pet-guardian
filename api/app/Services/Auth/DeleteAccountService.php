<?php

namespace App\Services\Auth;

use App\Enums\SponsorshipStatus;
use App\Enums\UserRole;
use App\Models\Notification;
use App\Models\Pet;
use App\Models\User;
use App\Services\Pet\PetService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;

class DeleteAccountService
{
    public function __construct(private readonly PetService $petService) {}

    /**
     * The database removes what belongs to the account; here goes what it cannot.
     * Reports about the account stay, with the copied text, for the team to conclude.
     */
    public function delete(User $user): void
    {
        abort_if($user->role === UserRole::ADMIN, 403, 'Contas de administrador não podem ser excluídas pelo site.');
        abort_if(
            $user->sponsorships()->whereIn('status', [SponsorshipStatus::ACTIVE, SponsorshipStatus::PAUSED, SponsorshipStatus::PAYMENT_FAILED])->exists(),
            409,
            'Cancele seus apoios mensais antes de excluir a conta.'
        );

        DB::transaction(function () use ($user): void {
            // Otherwise the pets of an organization or home would stay without anyone in charge.
            Pet::query()->managedBy($user)->get()->each(fn (Pet $pet) => $this->petService->remove($pet));

            $notified = Notification::query()->whereHas('actors', fn ($actors) => $actors->whereKey($user->id))->pluck('id');

            Password::deleteToken($user);
            $user->delete();

            // A notification needs someone who caused it.
            Notification::query()->whereKey($notified)->whereDoesntHave('actors')->delete();
        });
    }
}
