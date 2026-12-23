<?php

namespace App\Services\Transparency;

use App\Models\Organization;
use App\Models\Pet;
use App\Models\PetNeed;
use App\Models\TransparencyRecord;
use Illuminate\Database\Eloquent\Collection;

class TransparencyService
{
    public function list(): Collection
    {
        return TransparencyRecord::query()->with('petNeed')->latest()->get();
    }

    /** @return array{raised_total: float, spent_total: float, verified_organizations: int} */
    public function summary(): array
    {
        return [
            'raised_total' => (float) PetNeed::query()->sum('current_amount'),
            'spent_total' => (float) TransparencyRecord::query()->sum('amount'),
            'verified_organizations' => Organization::query()->where('verified', true)->count(),
        ];
    }

    public function byPet(Pet $pet): Collection
    {
        $needIds = $pet->needs()->pluck('id');

        return TransparencyRecord::query()
            ->with('petNeed')
            ->whereIn('pet_need_id', $needIds)
            ->latest()
            ->get();
    }
}
