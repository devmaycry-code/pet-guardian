<?php

namespace App\Http\Requests\Report;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreReportRequest extends FormRequest
{
    /** What people write to each other, unlike a profile. */
    private const TEXT_TARGETS = ['comment', 'conversation'];

    private const TEXT_REASONS = ['offensive_comment', 'spam', 'money_request'];

    public function authorize(): bool
    {
        return auth('api')->check();
    }

    public function rules(): array
    {
        return [
            'target_type' => ['required', 'string', 'max:80'],
            'target_id' => ['required', 'integer', 'min:1'],
            'reason' => ['required', 'string', 'max:140', Rule::when(in_array($this->input('target_type'), self::TEXT_TARGETS, true), [Rule::in(self::TEXT_REASONS)])],
            // The reported text already explains most of these reports.
            'description' => ['required_unless:target_type,'.implode(',', self::TEXT_TARGETS), 'nullable', 'string', 'max:5000'],
        ];
    }
}
