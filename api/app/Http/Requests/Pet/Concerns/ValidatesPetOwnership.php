<?php

namespace App\Http\Requests\Pet\Concerns;

use App\Enums\UserRole;
use App\Models\Pet;
use Illuminate\Database\Query\Builder;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;

trait ValidatesPetOwnership
{
    protected function isAdmin(): bool
    {
        return $this->user()?->role === UserRole::ADMIN;
    }

    /**
     * Restringe o vinculo a registros do proprio usuario, aceitando tambem o
     * vinculo que o pet ja possui para nao quebrar pets compartilhados.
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
