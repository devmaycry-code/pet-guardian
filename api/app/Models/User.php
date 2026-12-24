<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\NotificationType;
use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Tymon\JWTAuth\Contracts\JWTSubject;

class User extends Authenticatable implements JWTSubject
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'avatar',
        'bio',
        'city',
        'state',
        'verified_at',
        'trust_score',
    ];

    protected $attributes = ['session_version' => 0];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'google_sub',
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'muted_notifications' => 'array',
            'password' => 'hashed',
            'restricted_at' => 'datetime',
            'role' => UserRole::class,
            'session_version' => 'integer',
            'verified_at' => 'datetime',
        ];
    }

    public function getJWTIdentifier(): mixed
    {
        return $this->getKey();
    }

    public function getJWTCustomClaims(): array
    {
        return [
            'role' => $this->role?->value,
            'session' => $this->session_version,
        ];
    }

    /** Ties an e-mail change link to the current address and password; changing either one cancels it. */
    public function emailChangeHash(): string
    {
        return sha1($this->email.'|'.$this->session_version);
    }

    /** People appear to others only by their first name; organizations by the name of their profile. */
    public function publicName(): string
    {
        return $this->organization?->name ?? Str::before($this->name, ' ');
    }

    public function mutes(NotificationType $type): bool
    {
        return in_array($type->value, $this->muted_notifications ?? [], true);
    }

    public function blockedUsers()
    {
        return $this->belongsToMany(self::class, 'user_blocks', 'blocker_id', 'blocked_id')->withTimestamps();
    }

    /** A block by either side ends the contact between the two. */
    public function isBlockedWith(self $other): bool
    {
        return $this->blockedUsers()->whereKey($other->id)->exists()
            || $other->blockedUsers()->whereKey($this->id)->exists();
    }

    protected function email(): Attribute
    {
        return Attribute::set(fn (string $value): string => Str::lower($value));
    }

    public function organization()
    {
        return $this->hasOne(Organization::class);
    }

    public function temporaryHome()
    {
        return $this->hasOne(TemporaryHome::class);
    }

    public function followedPets()
    {
        return $this->belongsToMany(Pet::class, 'pet_follows')->withTimestamps();
    }

    public function sponsorships()
    {
        return $this->hasMany(Sponsorship::class);
    }
}
