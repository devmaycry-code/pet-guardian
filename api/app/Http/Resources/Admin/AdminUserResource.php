<?php

namespace App\Http\Resources\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminUserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'email_verified' => $this->email_verified_at !== null,
            'role' => $this->role,
            'city' => $this->city,
            'state' => $this->state,
            'restricted' => $this->restricted_at !== null,
            'pets_count' => (int) $this->pets_count,
            'created_at' => $this->created_at,
        ];
    }
}
