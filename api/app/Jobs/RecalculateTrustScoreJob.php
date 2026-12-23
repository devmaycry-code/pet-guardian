<?php

namespace App\Jobs;

use App\Models\Organization;
use App\Models\Pet;
use App\Models\TemporaryHome;
use App\Services\Trust\TrustScoreService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class RecalculateTrustScoreJob implements ShouldQueue
{
    use Queueable;

    public function __construct(public readonly string $targetType, public readonly int $targetId) {}

    public function handle(TrustScoreService $trustScoreService): void
    {
        $target = match ($this->targetType) {
            'organization' => Organization::query()->find($this->targetId),
            'temporary_home' => TemporaryHome::query()->find($this->targetId),
            'pet' => Pet::query()->find($this->targetId)?->responsible(),
            default => null,
        };

        if ($target) {
            $trustScoreService->recalculate($target);
        }
    }
}
