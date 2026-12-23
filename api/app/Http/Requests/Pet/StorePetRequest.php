<?php

namespace App\Http\Requests\Pet;

use App\Enums\PetStatus;
use App\Enums\UrgencyLevel;
use App\Http\Requests\Pet\Concerns\ValidatesPetOwnership;
use App\Models\Pet;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;

class StorePetRequest extends FormRequest
{
    use ValidatesPetOwnership;

    public function authorize(): bool
    {
        return $this->user()?->can('create', Pet::class) ?? false;
    }

    public function rules(): array
    {
        return [
            'organization_id' => [
                'nullable',
                Rule::requiredIf(fn (): bool => ! $this->isAdmin() && ! $this->filled('temporary_home_id')),
                $this->ownedBy('organizations', 'organization_id'),
            ],
            'temporary_home_id' => ['nullable', $this->ownedBy('temporary_homes', 'temporary_home_id')],
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'string', 'max:140', 'unique:pets,slug'],
            'species' => ['required', 'string', 'max:60'],
            'gender' => ['required', 'string', 'max:40'],
            'age' => ['required', 'string', 'max:60'],
            'size' => ['required', 'string', 'max:40'],
            'status' => ['sometimes', new Enum(PetStatus::class)],
            'urgency_level' => ['sometimes', new Enum(UrgencyLevel::class)],
            'story' => ['required', 'string'],
            'rescue_story' => ['nullable', 'string'],
            'avatar' => ['nullable', 'string', 'max:255'],
            'avatar_file' => ['nullable', 'file', 'image', 'max:5120'],
            'city' => ['required', 'string', 'max:120'],
            'state' => ['required', 'string', 'size:2'],
        ];
    }
}
