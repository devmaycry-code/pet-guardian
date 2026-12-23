<?php

namespace App\Http\Requests\Donation;

use App\Models\Pet;
use App\Services\Fraud\FraudScreeningService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreDonationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth('api')->check();
    }

    public function rules(): array
    {
        return [
            'pet_id' => ['required', Rule::exists('pets', 'id')->whereNull('hidden_at')],
            'pet_need_id' => ['nullable', 'exists:pet_needs,id'],
            'amount' => ['required', 'numeric', 'min:1'],
            'payment_method' => ['required', 'string', 'max:60'],
        ];
    }

    public function after(FraudScreeningService $fraudScreening): array
    {
        return [
            function (Validator $validator) use ($fraudScreening): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                if (! $fraudScreening->canReceiveSupport(Pet::find($this->input('pet_id'))?->responsible())) {
                    $validator->errors()->add('pet_id', FraudScreeningService::BLOCKED_MESSAGE);
                }
            },
        ];
    }
}
