<?php

namespace App\Http\Requests\Pet;

use App\Enums\PetStatus;
use App\Enums\UrgencyLevel;
use App\Http\Requests\Pet\Concerns\ValidatesPetOwnership;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;

class UpdatePetRequest extends FormRequest
{
    use ValidatesPetOwnership;

    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('pet')) ?? false;
    }

    public function rules(): array
    {
        $pet = $this->route('pet');

        return [
            'organization_id' => ['sometimes', 'nullable', $this->ownedBy('organizations', 'organization_id', $pet)],
            'temporary_home_id' => ['sometimes', 'nullable', $this->ownedBy('temporary_homes', 'temporary_home_id', $pet)],
            'name' => ['sometimes', 'string', 'max:120'],
            'slug' => ['sometimes', 'string', 'max:140', Rule::unique('pets', 'slug')->ignore($pet?->id)],
            'species' => ['sometimes', 'string', 'max:60'],
            'gender' => ['sometimes', 'string', 'max:40'],
            'age' => ['sometimes', 'string', 'max:60'],
            'size' => ['sometimes', 'string', 'max:40'],
            'status' => ['sometimes', new Enum(PetStatus::class)],
            'urgency_level' => ['sometimes', new Enum(UrgencyLevel::class)],
            'story' => ['sometimes', 'string'],
            'rescue_story' => ['nullable', 'string'],
            'avatar' => ['nullable', 'string', 'max:255'],
            'avatar_file' => ['nullable', 'file', 'image', 'max:5120'],
            'city' => ['sometimes', 'string', 'max:120'],
            'state' => ['sometimes', 'string', 'size:2'],
        ];
    }
}
