<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

class ConversationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user('api');
        $pet = $this->helpRequest->pet;

        return [
            'id' => $this->id,
            'with' => $this->otherSide($viewer)?->publicName(),
            'offered_by_me' => $this->user_id === $viewer->id,
            'pet' => ['name' => $pet->name, 'slug' => $pet->slug, 'hidden' => $pet->hidden_at !== null],
            'last_message' => $this->latestMessage ? [
                'excerpt' => Str::limit($this->latestMessage->content, 120),
                'mine' => $this->latestMessage->user_id === $viewer->id,
                'created_at' => $this->latestMessage->created_at,
            ] : null,
            'unread' => $this->isUnreadBy($viewer),
        ];
    }
}
