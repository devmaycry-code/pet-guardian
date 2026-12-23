<?php

namespace App\Http\Requests\Help;

use App\Enums\HelpType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Enum;

class StoreHelpRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('pet')) ?? false;
    }

    public function rules(): array
    {
        return [
            'type' => ['required', new Enum(HelpType::class)],
            'description' => ['required', 'string', 'max:1000'],
        ];
    }
}
