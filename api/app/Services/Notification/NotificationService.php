<?php

namespace App\Services\Notification;

use App\Enums\NotificationType;
use App\Jobs\SendPushJob;
use App\Models\HelpMessage;
use App\Models\HelpOffer;
use App\Models\Notification;
use App\Models\Pet;
use App\Models\TimelineComment;
use App\Models\TimelinePost;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

/** Events become notifications here. A failure is reported and never undoes the person's action. */
class NotificationService
{
    private const PER_PAGE = 20;

    public function list(User $user): LengthAwarePaginator
    {
        return Notification::query()
            ->shownTo($user)
            ->with([
                'pet:id,name,slug',
                'post:id,title',
                'helpOffer.firstMessage',
                'actors' => fn ($actors) => $actors->with('organization:id,user_id,name')
                    ->orderByDesc('notification_actors.updated_at')->orderByDesc('users.id')->limit(1),
            ])
            ->withCount('actors')
            ->latest('updated_at')
            ->latest('id')
            ->paginate(self::PER_PAGE);
    }

    public function unreadCount(User $user): int
    {
        return Notification::query()->shownTo($user)->unread()->count();
    }

    /** @param list<int> $ids */
    public function markRead(User $user, array $ids): void
    {
        // Straight to the table: reading does not move a notification to the top.
        Notification::query()->toBase()->where('user_id', $user->id)->whereIn('id', $ids)->whereNull('read_at')->update(['read_at' => now()]);
    }

    public function liked(TimelinePost $post, User $user): void
    {
        $this->notifyCaretakerOnce(NotificationType::LIKE, $post->pet, $user, $post);
    }

    public function unliked(TimelinePost $post, User $user): void
    {
        $this->withdraw($user, ['type' => NotificationType::LIKE, 'timeline_post_id' => $post->id]);
    }

    public function followed(Pet $pet, User $user): void
    {
        $this->notifyCaretakerOnce(NotificationType::FOLLOW, $pet, $user);
    }

    public function unfollowed(Pet $pet, User $user): void
    {
        $this->withdraw($user, ['type' => NotificationType::FOLLOW, 'pet_id' => $pet->id]);
    }

    public function helpOffered(Pet $pet, HelpOffer $offer): void
    {
        rescue(function () use ($pet, $offer): void {
            if ($caretaker = $offer->caretaker) {
                $this->notify($caretaker, NotificationType::HELP_OFFER, $pet, $offer->user, offer: $offer);
            }
        });
    }

    public function messaged(HelpMessage $message): void
    {
        rescue(function () use ($message): void {
            $offer = $message->offer;

            if ($recipient = $offer->otherSide($message->user)) {
                $this->notify($recipient, NotificationType::MESSAGE, $offer->helpRequest->pet, $message->user, offer: $offer);
            }
        });
    }

    public function markConversationRead(User $user, HelpOffer $offer): void
    {
        $this->markRead($user, Notification::query()->unread()->where('user_id', $user->id)->where('help_offer_id', $offer->id)->pluck('id')->all());
    }

    /** Tells the caretaker and whoever else commented; nobody gets both. */
    public function commented(TimelineComment $comment): void
    {
        $post = $comment->post;
        $caretaker = $post->pet->caretaker();

        if ($caretaker) {
            $this->notify($caretaker, NotificationType::COMMENT, $post->pet, $comment->user, $post);
        }

        User::query()
            ->whereIn('id', TimelineComment::query()->where('timeline_post_id', $post->id)->select('user_id'))
            ->whereKeyNot(array_filter([$comment->user_id, $caretaker?->id]))
            ->eachById(fn (User $user) => $this->notify($user, NotificationType::DISCUSSION, $post->pet, $comment->user, $post));
    }

    public function commentRemoved(TimelineComment $comment): void
    {
        if (TimelineComment::query()->where('timeline_post_id', $comment->timeline_post_id)->where('user_id', $comment->user_id)->exists()) {
            return;
        }

        foreach ([NotificationType::COMMENT, NotificationType::DISCUSSION] as $type) {
            $this->withdraw($comment->user, ['type' => $type, 'timeline_post_id' => $comment->timeline_post_id]);
        }
    }

    /** One notification for each follower, written in batches. */
    public function published(TimelinePost $post): void
    {
        $post->pet->followers()
            ->whereNotIn('users.id', array_filter([$post->user_id, $post->pet->caretaker()?->id]))
            ->chunkById(500, function (Collection $followers) use ($post): void {
                Notification::query()->insertOrIgnore($followers
                    ->reject(fn (User $follower) => $follower->mutes(NotificationType::PET_UPDATE))
                    ->map(fn (User $follower) => [
                        'user_id' => $follower->id,
                        'type' => NotificationType::PET_UPDATE->value,
                        'pet_id' => $post->pet_id,
                        'timeline_post_id' => $post->id,
                        'created_at' => $post->created_at,
                        'updated_at' => $post->created_at,
                    ])->values()->all());
            }, 'users.id', 'id');
    }

    /** Liking or following again is not news, even after the first notification was read. */
    private function notifyCaretakerOnce(NotificationType $type, Pet $pet, User $actor, ?TimelinePost $post = null): void
    {
        rescue(function () use ($type, $pet, $actor, $post): void {
            $caretaker = $pet->caretaker();
            $known = $caretaker && Notification::query()
                ->where(['user_id' => $caretaker->id, 'type' => $type, 'pet_id' => $pet->id, 'timeline_post_id' => $post?->id])
                ->whereHas('actors', fn ($actors) => $actors->whereKey($actor->id))
                ->exists();

            if ($caretaker && ! $known) {
                $this->notify($caretaker, $type, $pet, $actor, $post);
            }
        });
    }

    private function notify(User $recipient, NotificationType $type, Pet $pet, User $actor, ?TimelinePost $post = null, ?HelpOffer $offer = null): void
    {
        if ($recipient->is($actor) || $recipient->mutes($type)) {
            return;
        }

        $notification = Notification::query()->firstOrCreate([
            'user_id' => $recipient->id,
            'type' => $type,
            'pet_id' => $pet->id,
            'timeline_post_id' => $post?->id,
            'help_offer_id' => $offer?->id,
            'read_at' => null,
        ]);
        $notification->actors()->syncWithoutDetaching([$actor->id => ['updated_at' => now()]]);
        $notification->touch();

        // Once for each subject until it is read, like the bell.
        if ($notification->wasRecentlyCreated && PushService::covers($type)) {
            SendPushJob::queueFor($notification);
        }
    }

    /** Takes the person out of what was not read yet; a notification left with nobody is removed. */
    private function withdraw(User $actor, array $subject): void
    {
        rescue(fn () => Notification::query()
            ->unread()
            ->where($subject)
            ->whereHas('actors', fn ($actors) => $actors->whereKey($actor->id))
            ->eachById(function (Notification $notification) use ($actor): void {
                $notification->actors()->detach($actor->id);

                if ($notification->actors()->doesntExist()) {
                    $notification->delete();
                }
            }));
    }
}
