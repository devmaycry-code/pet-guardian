<?php

namespace App\Services\Pet;

use App\Enums\PetLetterEvent;
use App\Enums\PetStatus;
use App\Jobs\GeneratePetLetterJob;
use App\Models\Pet;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Str;

class PetService
{
    /**
     * @param  User|null  $viewer  required by the `followed` and `managed` filters
     */
    public function list(array $filters = [], ?User $viewer = null): LengthAwarePaginator
    {
        return Pet::query()
            ->with(['organization', 'needs', 'letters'])
            ->withCount(['followers', 'sponsorships'])
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->whereAny(
                ['name', 'city', 'species_name'],
                $query->getConnection()->getDriverName() === 'pgsql' ? 'ilike' : 'like',
                "%{$search}%"
            ))
            ->when($filters['species'] ?? null, fn ($query, $species) => $query->where('species', $species))
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['urgency_level'] ?? null, fn ($query, $urgency) => $query->where('urgency_level', $urgency))
            ->when($filters['followed'] ?? false, fn ($query) => $query->whereHas(
                'followers', fn ($followers) => $followers->whereKey($viewer?->id)
            ))
            ->when($filters['managed'] ?? false, fn ($query) => $query->where(fn ($managed) => $managed
                ->whereRelation('organization', 'user_id', $viewer?->id)
                ->orWhereRelation('temporaryHome', 'user_id', $viewer?->id)
            ))
            ->when(($filters['sort'] ?? null) === 'urgency', fn ($query) => $query
                ->whereNotIn('status', [PetStatus::ADOPTED, PetStatus::MEMORIAL])
                ->orderByRaw("CASE urgency_level WHEN 'CRITICAL' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END")
            )
            ->latest()
            ->latest('id')
            ->paginate($filters['per_page'] ?? 12);
    }

    public function show(Pet $pet): Pet
    {
        return $pet->load(['organization', 'temporaryHome', 'needs', 'timelinePosts', 'letters'])
            ->loadCount(['followers', 'sponsorships']);
    }

    public function create(array $data): Pet
    {
        $base = Str::slug($data['name']);
        $withSuffix = fn (): string => ($base ?: 'pet').'-'.Str::lower(Str::random(6));
        $slug = $base === '' || Pet::query()->where('slug', $base)->exists() ? $withSuffix() : $base;

        try {
            $pet = Pet::create($data + ['slug' => $slug]);
        } catch (UniqueConstraintViolationException) {
            // Another pet took the same address after the check above.
            $pet = Pet::create($data + ['slug' => $withSuffix()]);
        }

        return $pet->load('organization')->loadCount(['followers', 'sponsorships']);
    }

    public function update(Pet $pet, array $data): Pet
    {
        // A new species must not keep the name of the previous one.
        if (isset($data['species']) && $data['species'] !== $pet->species->value) {
            $data += ['species_name' => null];
        }

        $pet->update($data);

        if ($pet->wasChanged('status')) {
            GeneratePetLetterJob::queueFor($pet, PetLetterEvent::fromPetStatus($pet->status));
        }

        return $this->show($pet);
    }

    public function delete(Pet $pet): void
    {
        if ($pet->memorial_at) {
            return;
        }

        $pet->delete();
    }
}
