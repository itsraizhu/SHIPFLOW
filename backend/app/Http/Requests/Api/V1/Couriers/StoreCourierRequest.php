<?php

namespace App\Http\Requests\Api\V1\Couriers;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCourierRequest extends FormRequest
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
        if (is_array($this->input('services'))) {
            $payload['services'] = array_map(static function ($service) {
                if (! is_array($service)) {
                    return $service;
                }
                if (isset($service['code']) && is_string($service['code'])) {
                    $service['code'] = strtoupper(trim($service['code']));
                }
                if (isset($service['name']) && is_string($service['name'])) {
                    $service['name'] = trim($service['name']);
                }

                return $service;
            }, $this->input('services'));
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
        $userId = $this->user()?->id;

        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'code' => [
                'required',
                'string',
                'min:2',
                'max:30',
                'regex:/^[A-Z0-9_-]+$/',
                Rule::unique('couriers', 'code')->where('user_id', $userId),
            ],
            'is_active' => ['sometimes', 'boolean'],
            'services' => ['sometimes', 'array'],
            'services.*.name' => ['required', 'string', 'min:2', 'max:120'],
            'services.*.code' => ['required', 'string', 'min:2', 'max:30', 'regex:/^[A-Z0-9_-]+$/', 'distinct'],
            'services.*.is_active' => ['sometimes', 'boolean'],
        ];
    }
}
