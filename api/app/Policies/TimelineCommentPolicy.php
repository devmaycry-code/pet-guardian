<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\TimelineComment;
use App\Models\User;

class TimelineCommentPolicy
{
    public function delete(User $user, TimelineComment $comment): bool
    {
        return $comment->user_id === $user->id
            || $user->role === UserRole::ADMIN
            || $comment->post->pet->isManagedBy($user);
    }
}
