<?php

namespace App\Http\Requests\Pet;

use App\Enums\PetSpecies;
use App\Enums\PetStatus;
use App\Enums\UrgencyLevel;
use App\Http\Requests\Pet\Concerns\ValidatesPetOwnership;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;
use Illuminate\Validation\Validator;

class UpdatePetRequest extends FormRequest
{
    use ValidatesPetOwnership;

    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('pet')) ?? false;
    }

    /**
     * Checks the resulting pet, so moving a wild animal to another caretaker is also covered.
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isEmpty() && $this->hasAny(['wild', 'organization_id'])) {
                $pet = $this->route('pet');
                $this->requireVerifiedOrganizationForWild(
                    $validator,
                    $this->has('wild') ? $this->boolean('wild') : (bool) $pet->wild,
                    $this->has('organization_id') ? $this->input('organization_id') : $pet->organization_id,
                );
            }
        }];
    }

    public function rules(): array
    {
        $pet = $this->route('pet');

        return [
            'organization_id' => ['sometimes', 'nullable', $this->ownedBy('organizations', 'organization_id', $pet)],
            'temporary_home_id' => ['sometimes', 'nullable', $this->ownedBy('temporary_homes', 'temporary_home_id', $pet)],
            'name' => ['sometimes', 'string', 'max:120'],
            'slug' => ['sometimes', 'string', 'max:140', Rule::unique('pets', 'slug')->ignore($pet?->id)],
            'species' => ['sometimes', new Enum(PetSpecies::class)],
            'species_name' => [
                Rule::requiredIf(fn (): bool => $this->hasAny(['species', 'species_name'])
                    && $this->input('species', $pet?->species?->value) === PetSpecies::OTHER->value),
                'nullable', 'string', 'max:60',
            ],
            'wild' => ['sometimes', 'boolean'],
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
