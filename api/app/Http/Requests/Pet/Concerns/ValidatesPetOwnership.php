<?php

namespace App\Http\Requests\Pet\Concerns;

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\Pet;
use Illuminate\Database\Query\Builder;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;
use Illuminate\Validation\Validator;

trait ValidatesPetOwnership
{
    protected function isAdmin(): bool
    {
        return $this->user()?->role === UserRole::ADMIN;
    }

    /** Common accounts register their own pets, without an organization or home. */
    protected function isTutor(): bool
    {
        return $this->user()?->role === UserRole::USER;
    }

    protected function requireVerifiedOrganizationForWild(Validator $validator, bool $wild, mixed $organizationId): void
    {
        if (! $wild || $this->isAdmin()) {
            return;
        }

        if (! $organizationId || ! Organization::query()->whereKey($organizationId)->where('verified', true)->exists()) {
            $validator->errors()->add('wild', 'Só uma ONG verificada pode cadastrar animais silvestres.');
        }
    }

    /**
     * Restricts the link to the user's own records, also accepting the link
     * the pet already has so that shared pets keep working.
     */
    protected function ownedBy(string $table, string $column, ?Pet $pet = null): Exists
    {
        $rule = Rule::exists($table, 'id');

        if ($this->isAdmin()) {
            return $rule;
        }

        return $rule->where(function (Builder $query) use ($column, $pet): void {
            $query->where('user_id', $this->user()?->id);

            if ($pet?->{$column}) {
                $query->orWhere('id', $pet->{$column});
            }
        });
    }
}
