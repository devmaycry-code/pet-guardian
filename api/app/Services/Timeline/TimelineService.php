<?php

namespace App\Services\Timeline;

use App\Enums\PetLetterEvent;
use App\Jobs\GeneratePetLetterJob;
use App\Jobs\NotifyFollowersJob;
use App\Models\Pet;
use App\Models\TimelinePost;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class TimelineService
{
    private const FEED_PER_PAGE = 12;

    public function list(Pet $pet, ?User $viewer = null): Collection
    {
        return $this->newestWithCounts($pet->timelinePosts()->with('user')->getQuery(), $viewer)->get();
    }

    public function feed(User $user): LengthAwarePaginator
    {
        $posts = TimelinePost::query()
            ->with(['pet.organization.user', 'pet.temporaryHome.user', 'pet.tutor'])
            ->whereIn('pet_id', $user->followedPets()->visible()->select('pets.id'));

        return $this->newestWithCounts($posts, $user)->paginate(self::FEED_PER_PAGE);
    }

    private function newestWithCounts(Builder $posts, ?User $viewer): Builder
    {
        return $posts
            ->withCount(['likes', 'comments'])
            ->when($viewer, fn ($query) => $query->withExists([
                'likes as liked' => fn ($likes) => $likes->whereKey($viewer->id),
            ]))
            ->latest()
            ->latest('id');
    }

    public function create(Pet $pet, User $user, array $data): TimelinePost
    {
        $post = $pet->timelinePosts()->create($data + ['user_id' => $user->id])->refresh();

        GeneratePetLetterJob::queueFor($pet, PetLetterEvent::fromTimelineType($post->type));
        NotifyFollowersJob::queueFor($post);

        return $post;
    }
}
