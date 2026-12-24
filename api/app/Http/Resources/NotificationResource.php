<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'actor_name' => $this->actors->first()?->publicName(),
            'actors_count' => $this->actors_count,
            'pet' => $this->pet->only(['name', 'slug']),
            'update' => $this->post?->only(['id', 'title']),
            'message' => $this->helpOffer?->message,
            'read' => $this->read_at !== null,
            'updated_at' => $this->updated_at,
        ];
    }
}
