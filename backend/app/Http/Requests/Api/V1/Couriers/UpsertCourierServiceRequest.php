<?php

namespace App\Http\Requests\Api\V1\Couriers;

use App\Models\Courier;
use App\Models\CourierService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpsertCourierServiceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        $payload = [];
        if (is_string($this->input('code'))) {
            $payload['code'] = strtoupper(trim($this->input('code')));
        }
        if (is_string($this->input('name'))) {
            $payload['name'] = trim($this->input('name'));
        }
        if ($payload !== []) {
            $this->merge($payload);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Courier|null $courier */
        $courier = $this->route('courier');
        /** @var CourierService|null $service */
        $service = $this->route('service');

        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'code' => [
                'required',
                'string',
                'min:2',
                'max:30',
                'regex:/^[A-Z0-9_-]+$/',
                Rule::unique('courier_services', 'code')
                    ->where('courier_id', $courier?->id)
                    ->ignore($service?->id),
            ],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
