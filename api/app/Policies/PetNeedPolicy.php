<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Pet;
use App\Models\User;

class PetNeedPolicy
{
    public function createForPet(User $user, Pet $pet): bool
    {
        // Needs raise money, and tutors may not receive it.
        if ($pet->belongsToTutor()) {
            return false;
        }

        if ($user->role === UserRole::ADMIN) {
            return true;
        }

        return $pet->isManagedBy($user);
    }
}
