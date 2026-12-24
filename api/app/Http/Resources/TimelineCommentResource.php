<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TimelineCommentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user('api');

        return [
            'id' => $this->id,
            'content' => $this->content,
            'author' => [
                'name' => $this->user->publicName(),
                'caretaker' => $this->post->pet->isManagedBy($this->user),
            ],
            'mine' => $viewer?->id === $this->user_id,
            'can_delete' => $viewer?->can('delete', $this->resource) ?? false,
            'created_at' => $this->created_at,
        ];
    }
}
