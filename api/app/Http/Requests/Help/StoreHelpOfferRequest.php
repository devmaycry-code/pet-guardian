<?php

namespace App\Http\Requests\Help;

use Illuminate\Foundation\Http\FormRequest;

class StoreHelpOfferRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'message' => ['required', 'string', 'max:1000'],
        ];
    }
}
