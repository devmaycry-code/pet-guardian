<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HelpMessage extends Model
{
    protected $fillable = ['user_id', 'content'];

    /** The conversation goes to the top of the list. */
    protected $touches = ['offer'];

    public function offer()
    {
        return $this->belongsTo(HelpOffer::class, 'help_offer_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
