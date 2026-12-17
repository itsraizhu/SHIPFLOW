<?php

namespace App\Http\Requests\Api\V1\Reports;

use App\Enums\ShipmentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReportFilterRequest extends FormRequest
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
        $userId = $this->user()?->id;

        return [
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'status' => ['nullable', 'string', Rule::in(ShipmentStatus::values())],
            'courier_id' => [
                'nullable',
                'integer',
                Rule::exists('couriers', 'id')->where('user_id', $userId),
            ],
            'search' => ['nullable', 'string', 'max:160'],
            'locale' => ['sometimes', 'string', Rule::in(['en', 'id'])],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
