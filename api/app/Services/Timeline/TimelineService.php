<?php

namespace App\Services\Timeline;

use App\Enums\PetLetterEvent;
use App\Jobs\GeneratePetLetterJob;
use App\Models\Pet;
use App\Models\TimelinePost;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

class TimelineService
{
    public function list(Pet $pet, ?User $viewer = null): Collection
    {
        return $pet->timelinePosts()
            ->with('user')
            ->withCount('likes')
            ->when($viewer, fn ($query) => $query->withExists([
                'likes as liked' => fn ($likes) => $likes->whereKey($viewer->id),
            ]))
            ->latest()
            ->get();
    }

    public function create(Pet $pet, User $user, array $data): TimelinePost
    {
        $post = $pet->timelinePosts()->create($data + ['user_id' => $user->id])->refresh();

        GeneratePetLetterJob::queueFor($pet, PetLetterEvent::fromTimelineType($post->type));

        return $post;
    }
}
