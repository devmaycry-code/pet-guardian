<?php

namespace App\Http\Resources\Admin;

use App\Http\Resources\ReportResource;
use Illuminate\Http\Request;

class AdminReportResource extends ReportResource
{
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'target_name' => $this->target_name,
            'target_slug' => $this->targetPet?->slug,
            'target_hidden' => $this->targetPet?->hidden_at !== null,
            'comment' => $this->when($this->target_type === 'comment', fn (): array => [
                'text' => $this->target_text,
                'exists' => $this->targetComment !== null,
                'pet_slug' => $this->targetComment?->post->pet->slug,
                'update_id' => $this->targetComment?->timeline_post_id,
            ]),
            'conversation' => $this->when($this->target_type === 'conversation', fn (): array => json_decode($this->target_text, true)),
            // Whom the team can stop from commenting and talking.
            'author' => $this->when($this->target_user_id !== null, fn (): array => [
                'id' => $this->target_user_id,
                'restricted' => $this->targetUser->restricted_at !== null,
            ]),
            'reporter_name' => $this->reporter?->name,
            'resolution_note' => $this->resolution_note,
        ];
    }
}
