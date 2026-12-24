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

    /** Follows the visibility of its pet. */
    public function resolveRouteBinding($value, $field = null): ?Model
    {
        $post = parent::resolveRouteBinding($value, $field);

        return $post?->pet->isVisibleTo(auth('api')->user()) ? $post : null;
    }

    public function comments()
    {
        return $this->hasMany(TimelineComment::class);
    }

    public function likes()
    {
        return $this->belongsToMany(User::class, 'timeline_post_likes')->withTimestamps();
    }
}
