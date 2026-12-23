<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TimelinePost extends Model
{
    protected $fillable = ['pet_id', 'user_id', 'title', 'content', 'type', 'image', 'donation_url'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function pet()
    {
        return $this->belongsTo(Pet::class);
    }

    public function likes()
    {
        return $this->belongsToMany(User::class, 'timeline_post_likes')->withTimestamps();
    }
}
