<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class HelpRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'description' => $this->description,
            'my_offer_id' => $this->whenLoaded('offers', fn () => $this->offers->first()?->id),
            'created_at' => $this->created_at,
        ];
    }
}
