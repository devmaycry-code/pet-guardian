<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HelpOffer extends Model
{
    protected $fillable = ['user_id', 'message'];

    public function helpRequest()
    {
        return $this->belongsTo(HelpRequest::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
