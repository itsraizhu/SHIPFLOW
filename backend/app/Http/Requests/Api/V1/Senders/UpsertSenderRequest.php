<?php

namespace App\Http\Requests\Api\V1\Senders;

use Illuminate\Foundation\Http\FormRequest;

class UpsertSenderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:160'],
            'phone' => ['required', 'string', 'min:6', 'max:40'],
            'address' => ['required', 'string', 'min:5', 'max:1000'],
            'province' => ['required', 'string', 'min:2', 'max:120'],
            'city' => ['required', 'string', 'min:2', 'max:120'],
            'district' => ['required', 'string', 'min:2', 'max:120'],
            'subdistrict' => ['nullable', 'string', 'max:120'],
            'postal_code' => ['required', 'string', 'min:4', 'max:20'],
            'is_default' => ['sometimes', 'boolean'],
        ];
    }
}
