<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** An offer of help and the private conversation it opens. */
class HelpOffer extends Model
{
    protected $fillable = ['user_id', 'caretaker_id'];

    public function helpRequest()
    {
        return $this->belongsTo(HelpRequest::class);
    }

    /** Who offered help. */
    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function caretaker()
    {
        return $this->belongsTo(User::class, 'caretaker_id');
    }

    public function messages()
    {
        return $this->hasMany(HelpMessage::class);
    }

    public function firstMessage()
    {
        return $this->hasOne(HelpMessage::class)->oldestOfMany();
    }

    public function latestMessage()
    {
        return $this->hasOne(HelpMessage::class)->latestOfMany();
    }

    public function scopeOf(Builder $query, ?User $user): void
    {
        $query->where(fn (Builder $sides) => $sides->where('user_id', $user?->id ?? 0)->orWhere('caretaker_id', $user?->id ?? 0));
    }

    /** Only the two people have access; for anyone else, the team included, it does not exist. */
    public function resolveRouteBindingQuery($query, $value, $field = null)
    {
        return parent::resolveRouteBindingQuery($query, $value, $field)->of(auth('api')->user());
    }

    public function otherSide(User $user): ?User
    {
        return $this->user_id === $user->id ? $this->caretaker : $this->user;
    }

    public function readColumn(User $user): string
    {
        return $this->user_id === $user->id ? 'helper_read_id' : 'caretaker_read_id';
    }

    public function isUnreadBy(User $user): bool
    {
        return $this->latestMessage
            && $this->latestMessage->user_id !== $user->id
            && $this->latestMessage->id > $this->{$this->readColumn($user)};
    }

    /** False when a side blocked the other or left, or when the team took the pet down. */
    public function isOpen(): bool
    {
        return $this->caretaker
            && $this->helpRequest->pet->hidden_at === null
            && ! $this->user->isBlockedWith($this->caretaker);
    }
}
