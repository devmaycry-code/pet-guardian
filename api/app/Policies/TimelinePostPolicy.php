<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Pet;
use App\Models\TimelinePost;
use App\Models\User;

class TimelinePostPolicy
{
    public function createForPet(User $user, Pet $pet): bool
    {
        if ($user->role === UserRole::ADMIN) {
            return true;
        }

        return $pet->isManagedBy($user);
    }

    public function delete(User $user, TimelinePost $post): bool
    {
        return $this->createForPet($user, $post->pet);
    }
}
