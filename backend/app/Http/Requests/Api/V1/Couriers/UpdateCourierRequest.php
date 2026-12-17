<?php

namespace App\Http\Requests\Api\V1\Couriers;

use App\Models\Courier;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCourierRequest extends FormRequest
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
        $userId = $this->user()?->id;
        /** @var Courier|null $courier */
        $courier = $this->route('courier');

        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'code' => [
                'required',
                'string',
                'min:2',
                'max:30',
                'regex:/^[A-Z0-9_-]+$/',
                Rule::unique('couriers', 'code')
                    ->where('user_id', $userId)
                    ->ignore($courier?->id),
            ],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
