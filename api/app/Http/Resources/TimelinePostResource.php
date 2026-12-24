<?php

namespace App\Http\Resources;

use App\Rules\FundraiserUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TimelinePostResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'pet_id' => $this->pet_id,
            'user_id' => $this->user_id,
            'title' => $this->title,
            'content' => $this->content,
            'type' => $this->type,
            'image' => $this->image,
            'likes_count' => $this->whenCounted('likes'),
            'comments_count' => $this->whenCounted('comments'),
            'liked' => $this->whenHas('liked'),
            'pet' => $this->whenLoaded('pet', fn (): array => $this->pet->only(['id', 'name', 'slug'])),
            // Below 'pet', because reading the caretaker loads that relation.
            'fundraiser' => $this->fundraiser(),
            'created_at' => $this->created_at,
        ];
    }

    /** @return array{url: string, site: string, published_by: ?string}|null */
    private function fundraiser(): ?array
    {
        // Checked again on output: a site removed from the list stops being linked.
        $site = $this->donation_url ? FundraiserUrl::siteName($this->donation_url) : null;

        return $site
            ? ['url' => $this->donation_url, 'site' => $site, 'published_by' => $this->pet->caretakerName()]
            : null;
    }
}
