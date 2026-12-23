<?php

namespace App\Http\Resources\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ResponsibleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->trustTargetType(),
            'name' => $this->name ?? $this->user?->name,
            'description' => $this->description,
            'city' => $this->city,
            'state' => $this->state,
            'cnpj' => $this->cnpj,
            'phone' => $this->phone,
            'contact_email' => $this->email ?? $this->user?->email,
            'website' => $this->website,
            'owner_name' => $this->user?->name,
            'verified' => $this->verified,
            'verified_at' => $this->verified_at,
            'trust_score' => $this->trust_score,
            'created_at' => $this->created_at,
        ];
    }
}
