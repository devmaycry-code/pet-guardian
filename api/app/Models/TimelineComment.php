<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TimelineComment extends Model
{
    protected $fillable = ['user_id', 'content'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function post()
    {
        return $this->belongsTo(TimelinePost::class, 'timeline_post_id');
    }
}
