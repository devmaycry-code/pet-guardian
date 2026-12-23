<?php

namespace App\Http\Requests\Pet;

use App\Enums\HelpType;
use App\Enums\PetSpecies;
use App\Enums\PetStatus;
use App\Enums\UrgencyLevel;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;

class IndexPetRequest extends FormRequest
{
    public const MAX_PER_PAGE = 50;

    /**
     * The list is public; only the filters about the user need a login.
     */
    public function authorize(): bool
    {
        if (($this->boolean('followed') || $this->boolean('managed')) && ! $this->user('api')) {
            throw new AuthenticationException;
        }

        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:120'],
            'species' => ['nullable', new Enum(PetSpecies::class)],
            'status' => ['nullable', new Enum(PetStatus::class)],
            'urgency_level' => ['nullable', new Enum(UrgencyLevel::class)],
            'sort' => ['nullable', 'in:latest,urgency'],
            'followed' => ['nullable', 'boolean'],
            'managed' => ['nullable', 'boolean'],
            'help' => ['nullable', Rule::in(['1', ...array_column(HelpType::cases(), 'value')])],
            'supportable' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:'.self::MAX_PER_PAGE],
        ];
    }
}
