<?php

namespace App\Models\Concerns;

use App\Jobs\RecalculateTrustScoreJob;

trait HasTrustScore
{
    abstract public function trustTargetType(): string;

    protected static function bootHasTrustScore(): void
    {
        static::saved(function (self $model): void {
            if ($model->wasRecentlyCreated || $model->wasChanged(['verified', 'transparency_score'])) {
                RecalculateTrustScoreJob::dispatch($model->trustTargetType(), $model->id)->afterCommit();
            }
        });
    }
}
