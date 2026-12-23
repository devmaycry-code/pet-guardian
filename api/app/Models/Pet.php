<?php

namespace App\Models;

use App\Enums\PetSpecies;
use App\Enums\PetStatus;
use App\Enums\UrgencyLevel;
use Illuminate\Database\Eloquent\Model;

class Pet extends Model
{
    protected $fillable = [
        'organization_id',
        'temporary_home_id',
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
