<?php

namespace App\Http\Requests\Report;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreReportRequest extends FormRequest
{
    private const COMMENT_REASONS = ['offensive_comment', 'spam', 'money_request'];

    public function authorize(): bool
    {
        return auth('api')->check();
    }

    public function rules(): array
    {
        return [
            'target_type' => ['required', 'string', 'max:80'],
            'target_id' => ['required', 'integer', 'min:1'],
            'reason' => ['required', 'string', 'max:140', Rule::when($this->input('target_type') === 'comment', [Rule::in(self::COMMENT_REASONS)])],
            // The reported text already explains most comment reports.
            'description' => ['required_unless:target_type,comment', 'nullable', 'string', 'max:5000'],
        ];
    }
}
