<?php

namespace App\Http\Requests\Timeline;

use App\Enums\TimelinePostType;
use App\Models\TimelinePost;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Enum;

class StoreTimelinePostRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('createForPet', [TimelinePost::class, $this->route('pet')]) ?? false;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:140'],
            'content' => ['required', 'string'],
            'type' => ['sometimes', new Enum(TimelinePostType::class)],
            'image' => ['nullable', 'string', 'max:255'],
        ];
    }
}
