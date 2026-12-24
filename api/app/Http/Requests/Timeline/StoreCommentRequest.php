<?php

namespace App\Http\Requests\Timeline;

use App\Rules\WithoutLinks;
use Illuminate\Foundation\Http\FormRequest;

class StoreCommentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth('api')->check();
    }

    public function rules(): array
    {
        return [
            'content' => ['required', 'string', 'max:500', new WithoutLinks],
        ];
    }
}
