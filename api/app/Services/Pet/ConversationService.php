<?php

namespace App\Services\Pet;

use App\Models\HelpMessage;
use App\Models\HelpOffer;
use App\Models\User;
use App\Services\Notification\NotificationService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;

class ConversationService
{
    private const PER_PAGE = 20;

    private const MESSAGES_PER_PAGE = 30;

    public function __construct(private readonly NotificationService $notifications) {}

    public function list(User $user): LengthAwarePaginator
    {
        return HelpOffer::query()
            ->of($user)
            ->with(['helpRequest.pet:id,name,slug,hidden_at', 'user.organization', 'caretaker.organization', 'latestMessage'])
            ->latest('updated_at')
            ->latest('id')
            ->paginate(self::PER_PAGE);
    }

    /** Newest first; with `$after`, what arrived since that message, in order. */
    public function messages(HelpOffer $offer, ?int $after): LengthAwarePaginator
    {
        return $after === null
            ? $offer->messages()->latest('id')->paginate(self::MESSAGES_PER_PAGE)
            : $offer->messages()->where('id', '>', $after)->oldest('id')->paginate(self::MESSAGES_PER_PAGE);
    }

    public function send(HelpOffer $offer, User $user, string $content): HelpMessage
    {
        if (! $offer->isOpen()) {
            throw ValidationException::withMessages(['content' => 'Esta conversa foi encerrada.']);
        }

        $message = $offer->messages()->create(['user_id' => $user->id, 'content' => $content]);
        $this->notifications->messaged($message);

        return $message;
    }

    /** Marks up to the last message shown, so one that arrives meanwhile stays new. */
    public function markRead(HelpOffer $offer, User $user, int $lastId): void
    {
        $column = $offer->readColumn($user);
        // Straight to the table: reading does not move the conversation to the top.
        HelpOffer::query()->toBase()->where('id', $offer->id)->where($column, '<', $lastId)->update([$column => $lastId]);

        if (! $offer->messages()->where('id', '>', $lastId)->where('user_id', '!=', $user->id)->exists()) {
            $this->notifications->markConversationRead($user, $offer);
        }
    }

    public function setBlocked(HelpOffer $offer, User $user, bool $blocked): void
    {
        $other = $offer->otherSide($user);

        if ($other && $blocked) {
            $user->blockedUsers()->syncWithoutDetaching([$other->id]);
        } elseif ($other) {
            $user->blockedUsers()->detach($other->id);
        }
    }
}
