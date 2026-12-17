<?php

namespace App\Http\Requests\Api\V1\Shipments;

use App\Enums\ShipmentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TransitionShipmentStatusRequest extends FormRequest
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
            'status' => ['required', 'string', Rule::in(ShipmentStatus::values())],
            'note' => ['nullable', 'string', 'max:500'],
        ];
    }
}
