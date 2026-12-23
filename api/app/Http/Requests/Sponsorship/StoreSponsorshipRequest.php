<?php

namespace App\Http\Requests\Sponsorship;

use App\Models\Organization;
use App\Models\Pet;
use App\Services\Fraud\FraudScreeningService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreSponsorshipRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth('api')->check();
    }

    public function rules(): array
    {
        return [
            'pet_id' => ['nullable', 'required_without:organization_id', Rule::exists('pets', 'id')->whereNull('hidden_at')],
            'organization_id' => ['nullable', 'required_without:pet_id', 'exists:organizations,id'],
            'monthly_amount' => ['required', 'numeric', 'min:1'],
        ];
    }

    public function after(FraudScreeningService $fraudScreening): array
    {
        return [
            function (Validator $validator) use ($fraudScreening): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $field = $this->filled('organization_id') ? 'organization_id' : 'pet_id';
                $responsible = $field === 'organization_id'
                    ? Organization::find($this->input('organization_id'))
                    : Pet::find($this->input('pet_id'))?->responsible();

                if (! $fraudScreening->canReceiveSupport($responsible)) {
                    $validator->errors()->add($field, FraudScreeningService::BLOCKED_MESSAGE);
                }
            },
        ];
    }
}
