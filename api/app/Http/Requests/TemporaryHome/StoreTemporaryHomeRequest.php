<?php

namespace App\Http\Requests\TemporaryHome;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

class StoreTemporaryHomeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === UserRole::TEMPORARY_HOME;
    }

    public function rules(): array
    {
        return [
            'description' => ['required', 'string', 'max:2000'],
            'capacity' => ['required', 'integer', 'min:1', 'max:100'],
            'city' => ['required', 'string', 'max:120'],
            'state' => ['required', 'string', 'size:2'],
        ];
    }
}
