<?php

namespace App\Models;

use App\Models\Concerns\HasTrustScore;
use Illuminate\Database\Eloquent\Model;

class TemporaryHome extends Model
{
    use HasTrustScore;

    protected $fillable = ['user_id', 'description', 'capacity', 'available_slots', 'city', 'state', 'verified', 'verified_at', 'verified_by', 'trust_score'];

    protected function casts(): array
    {
        return ['verified' => 'boolean', 'verified_at' => 'datetime'];
    }

    public function trustTargetType(): string
    {
        return 'temporary_home';
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
