<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TemporaryHomeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'description' => $this->description,
            'capacity' => $this->capacity,
            'available_slots' => $this->available_slots,
            'city' => $this->city,
            'state' => $this->state,
            'verified' => $this->verified,
            'trust_score' => $this->trust_score,
        ];
    }
}
