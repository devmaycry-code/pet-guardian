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
            'reporter_name' => $this->reporter?->name,
            'resolution_note' => $this->resolution_note,
        ];
    }
}
