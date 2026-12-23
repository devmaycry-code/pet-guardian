<?php

namespace App\Services\Trust;

use App\Enums\ReportStatus;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\Report;
use App\Models\TemporaryHome;
use Illuminate\Database\Eloquent\Builder;

class TrustScoreService
{
    private const VERIFIED_POINTS = 50;

    private const CONFIRMED_REPORT_PENALTY = 20;

    public function calculate(bool $verified, int $transparencyScore = 0, int $confirmedReports = 0): int
    {
        $score = ($verified ? self::VERIFIED_POINTS : 0)
            + intdiv($transparencyScore, 2)
            - ($confirmedReports * self::CONFIRMED_REPORT_PENALTY);

        return max(0, min(100, $score));
    }

    public function recalculate(Organization|TemporaryHome $target): int
    {
        $score = $this->calculate(
            (bool) $target->verified,
            (int) $target->transparency_score,
            $this->confirmedReports($target),
        );

        $target->update(['trust_score' => $score]);

        return $score;
    }

    /**
     * Apenas denuncias julgadas procedentes contam: denuncias abertas nao podem
     * derrubar o score, senao bastaria denunciar em massa.
     */
    private function confirmedReports(Organization|TemporaryHome $target): int
    {
        $petIds = $target instanceof Organization
            ? Pet::query()->where('organization_id', $target->id)->select('id')
            : Pet::query()->where('temporary_home_id', $target->id)->whereNull('organization_id')->select('id');

        return Report::query()
            ->where('status', ReportStatus::RESOLVED->value)
            ->where(fn (Builder $query) => $query
                ->where(fn (Builder $direct) => $direct
                    ->where('target_type', $target->trustTargetType())
                    ->where('target_id', $target->id))
                ->orWhere(fn (Builder $viaPet) => $viaPet
                    ->where('target_type', 'pet')
                    ->whereIn('target_id', $petIds)))
            ->count();
    }
}
