<?php

namespace App\Models;

use App\Enums\PetSpecies;
use App\Enums\PetStatus;
use App\Enums\UrgencyLevel;
use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Pet extends Model
{
    protected $fillable = [
        'organization_id',
        'temporary_home_id',
        'user_id',
        'name',
        'slug',
        'species',
        'species_name',
        'wild',
        'gender',
        'age',
        'size',
        'status',
        'urgency_level',
        'story',
        'rescue_story',
        'avatar',
        'city',
        'state',
        'adopted_at',
        'memorial_at',
        'verified',
    ];

    protected function casts(): array
    {
        return [
            'species' => PetSpecies::class,
            'wild' => 'boolean',
            'status' => PetStatus::class,
            'urgency_level' => UrgencyLevel::class,
            'adopted_at' => 'datetime',
            'memorial_at' => 'datetime',
            'verified' => 'boolean',
            'hidden_at' => 'datetime',
        ];
    }

    public function organization()
    {
        return $this->belongsTo(Organization::class);
    }

    public function temporaryHome()
    {
        return $this->belongsTo(TemporaryHome::class);
    }

    /**
     * Who answers for the pet's funds: the organization takes precedence over the temporary home.
     */
    public function responsible(): Organization|TemporaryHome|null
    {
        return $this->organization ?? $this->temporaryHome;
    }

    /** Owner of a personal pet; empty for organizations and temporary homes. */
    public function tutor()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function belongsToTutor(): bool
    {
        return $this->user_id !== null && $this->organization_id === null && $this->temporary_home_id === null;
    }

    public function isManagedBy(User $user): bool
    {
        return in_array($user->id, [$this->organization?->user_id, $this->temporaryHome?->user_id, $this->user_id], true);
    }

    public function caretaker(): ?User
    {
        return $this->responsible()?->user ?? $this->tutor;
    }

    /** Public name of who takes care of the pet; people appear only by their first name. */
    public function caretakerName(): ?string
    {
        $caretaker = $this->caretaker();

        return $this->organization?->name ?? ($caretaker ? Str::before($caretaker->name, ' ') : null);
    }

    /** Same rule as `isManagedBy`, for queries. */
    public function scopeManagedBy(Builder $query, ?User $user): void
    {
        $query->where(fn (Builder $managed) => $managed
            ->whereRelation('organization', 'user_id', $user?->id)
            ->orWhereRelation('temporaryHome', 'user_id', $user?->id)
            ->orWhere('user_id', $user?->id));
    }

    /** Pets the team has not taken down. */
    public function scopeVisible(Builder $query): void
    {
        $query->whereNull('pets.hidden_at');
    }

    /** A pet taken down only exists for its caretakers and the team. */
    public function isVisibleTo(?User $viewer): bool
    {
        return ! $this->hidden_at || ($viewer && ($viewer->role === UserRole::ADMIN || $this->isManagedBy($viewer)));
    }

    public function resolveRouteBinding($value, $field = null): ?Model
    {
        $pet = parent::resolveRouteBinding($value, $field);

        return $pet?->isVisibleTo(auth('api')->user()) ? $pet : null;
    }

    public function helpRequests()
    {
        return $this->hasMany(HelpRequest::class);
    }

    public function openHelpRequest()
    {
        return $this->hasOne(HelpRequest::class)->whereNull('closed_at');
    }

    public function needs()
    {
        return $this->hasMany(PetNeed::class);
    }

    public function timelinePosts()
    {
        return $this->hasMany(TimelinePost::class);
    }

    public function letters()
    {
        return $this->hasMany(PetLetter::class);
    }

    public function sponsorships()
    {
        return $this->hasMany(Sponsorship::class);
    }

    public function followers()
    {
        return $this->belongsToMany(User::class, 'pet_follows')->withTimestamps();
    }
}
