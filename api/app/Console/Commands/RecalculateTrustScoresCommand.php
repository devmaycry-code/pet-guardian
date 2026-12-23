<?php

namespace App\Console\Commands;

use App\Models\Organization;
use App\Models\TemporaryHome;
use App\Services\Trust\TrustScoreService;
use Illuminate\Console\Command;

class RecalculateTrustScoresCommand extends Command
{
    protected $signature = 'trust:recalculate';

    protected $description = 'Recalculate the trust score of every organization and temporary home.';

    public function handle(TrustScoreService $trustScoreService): int
    {
        $total = 0;

        foreach ([Organization::class, TemporaryHome::class] as $model) {
            foreach ($model::query()->lazyById() as $target) {
                $trustScoreService->recalculate($target);
                $total++;
            }
        }

        $this->info("Recalculated {$total} trust score(s).");

        return self::SUCCESS;
    }
}
