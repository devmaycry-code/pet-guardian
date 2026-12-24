<?php

namespace App\Models;

use App\Enums\NotificationType;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;

class Notification extends Model
{
    use MassPrunable;

    protected $fillable = ['user_id', 'type', 'pet_id', 'timeline_post_id', 'help_offer_id', 'read_at'];

    protected function casts(): array
    {
        return ['type' => NotificationType::class, 'read_at' => 'datetime'];
    }

    public function pet()
    {
        return $this->belongsTo(Pet::class);
    }

    public function post()
    {
        return $this->belongsTo(TimelinePost::class, 'timeline_post_id');
    }

    public function helpOffer()
    {
        return $this->belongsTo(HelpOffer::class);
    }

    /** People behind the event; empty when the pet itself is the subject. */
    public function actors()
    {
        return $this->belongsToMany(User::class, 'notification_actors')->withTimestamps();
    }

    public function scopeUnread(Builder $query): void
    {
        $query->whereNull('read_at');
    }

    /** What the person can open: pets the team took down do not count. */
    public function scopeShownTo(Builder $query, User $user): void
    {
        $query->where('user_id', $user->id)->whereHas('pet', fn (Builder $pet) => $pet->visible());
    }

    public function prunable(): Builder
    {
        return static::query()->where('read_at', '<', now()->subDays(90));
    }
}
