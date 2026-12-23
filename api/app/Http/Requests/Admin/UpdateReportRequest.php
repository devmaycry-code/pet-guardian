<?php

namespace App\Http\Requests\Admin;

use App\Enums\ReportStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateReportRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'status' => ['required', Rule::enum(ReportStatus::class)->except(ReportStatus::OPEN)],
            'resolution_note' => ['nullable', 'required_unless:status,'.ReportStatus::REVIEWING->value, 'string', 'max:2000'],
        ];
    }
}
