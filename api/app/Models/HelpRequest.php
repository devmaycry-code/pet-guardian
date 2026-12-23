<?php

namespace App\Models;

use App\Enums\HelpType;
use Illuminate\Database\Eloquent\Model;

class HelpRequest extends Model
{
    protected $fillable = ['type', 'description', 'closed_at'];

    protected function casts(): array
    {
        return ['type' => HelpType::class, 'closed_at' => 'datetime'];
    }

    public function pet()
    {
        return $this->belongsTo(Pet::class);
    }

    public function offers()
    {
        return $this->hasMany(HelpOffer::class);
    }
}
