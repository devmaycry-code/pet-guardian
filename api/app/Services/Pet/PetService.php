<?php

namespace App\Services\Pet;

use App\Enums\PetLetterEvent;
use App\Enums\PetStatus;
use App\Enums\UrgencyLevel;
use App\Enums\UserRole;
use App\Jobs\GeneratePetLetterJob;
use App\Models\Pet;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PetService
{
    /** Fields that rank pets, notify followers or load outside images stay out of the tutors' reach. */
    private const NOT_FOR_TUTORS = ['status', 'urgency_level', 'avatar'];

    /**
     * @param  User|null  $viewer  required by the `followed` and `managed` filters
     */
    public function list(array $filters = [], ?User $viewer = null): LengthAwarePaginator
    {
        return Pet::query()
            ->with(['organization', 'tutor', 'openHelpRequest', 'needs', 'letters'])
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
            ->when($filters['managed'] ?? false, fn ($query) => $query->managedBy($viewer), fn ($query) => $query->visible())
            ->when($filters['help'] ?? null, fn ($query, $help) => $query->whereHas(
                'openHelpRequest', fn ($request) => $request->when($help !== '1', fn ($typed) => $typed->where('type', $help))
            ))
            ->when($filters['supportable'] ?? false, fn ($query) => $query->where(fn ($funded) => $funded
                ->whereNotNull('organization_id')->orWhereNotNull('temporary_home_id')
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
        return $pet->load(['organization', 'temporaryHome', 'tutor', 'openHelpRequest', 'needs', 'timelinePosts', 'letters'])
            // Only the viewer's own offer, to lead back to the conversation.
            ->load(['openHelpRequest.offers' => fn ($offers) => $offers->where('user_id', auth('api')->id() ?? 0)])
            ->loadCount(['followers', 'sponsorships']);
    }

    public function create(array $data, User $author): Pet
    {
        if ($author->role === UserRole::USER) {
            $data = ['user_id' => $author->id, 'urgency_level' => UrgencyLevel::LOW] + Arr::except($data, self::NOT_FOR_TUTORS);
        }

        $base = Str::slug($data['name']);
        $withSuffix = fn (): string => ($base ?: 'pet').'-'.Str::lower(Str::random(6));
        $slug = $base === '' || Pet::query()->where('slug', $base)->exists() ? $withSuffix() : $base;

        try {
            $pet = Pet::create($data + ['slug' => $slug]);
        } catch (UniqueConstraintViolationException) {
            // Another pet took the same address after the check above.
            $pet = Pet::create($data + ['slug' => $withSuffix()]);
        }

        // Brings the defaults filled in by the database.
        return $pet->refresh();
    }

    public function update(Pet $pet, array $data, User $author): Pet
    {
        if ($pet->belongsToTutor() && $author->role !== UserRole::ADMIN) {
            $data = Arr::except($data, self::NOT_FOR_TUTORS);
        }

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

        $this->remove($pet);
    }

    /** Also removes the photos, once the database confirms. */
    public function remove(Pet $pet): void
    {
        $pet->delete();
        DB::afterCommit(fn () => Storage::disk('public')->deleteDirectory("pets/{$pet->id}"));
    }
}
