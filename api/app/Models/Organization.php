<?php

namespace App\Models;

use App\Models\Concerns\HasTrustScore;
use Illuminate\Database\Eloquent\Model;

class Organization extends Model
{
    use HasTrustScore;

    protected $fillable = [
        'user_id',
        'name',
        'slug',
        'description',
        'cnpj',
        'phone',
        'email',
        'website',
        'city',
        'state',
        'verified',
        'verified_at',
        'verified_by',
        'trust_score',
        'transparency_score',
    ];

    protected function casts(): array
    {
        return ['verified' => 'boolean', 'verified_at' => 'datetime'];
    }

    public function trustTargetType(): string
    {
        return 'organization';
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function pets()
    {
        return $this->hasMany(Pet::class);
    }
}
