<?php

namespace App\Services\Organization;

use App\Models\Organization;
use App\Models\TemporaryHome;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ResponsibleProfileService
{
    public function createOrganization(User $user, array $data): Organization
    {
        return $this->createOnce($user, 'organization', fn () => $user->organization()->create($data + [
            'slug' => Str::slug($data['name']).'-'.Str::lower(Str::random(6)),
        ])->refresh());
    }

    public function createTemporaryHome(User $user, array $data): TemporaryHome
    {
        return $this->createOnce($user, 'temporaryHome', fn () => $user->temporaryHome()->create($data + [
            'available_slots' => $data['capacity'],
        ])->refresh());
    }

    /**
     * Locks the user so that two simultaneous requests cannot create two profiles.
     */
    private function createOnce(User $user, string $relation, Closure $create): Organization|TemporaryHome
    {
        return DB::transaction(function () use ($user, $relation, $create): Organization|TemporaryHome {
            User::query()->whereKey($user->id)->lockForUpdate()->first();

            if ($user->{$relation}()->exists()) {
                throw ValidationException::withMessages(['profile' => ['Esta conta já possui um perfil de responsável.']]);
            }

            return $create();
        });
    }
}
