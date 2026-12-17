<?php

namespace App\Http\Requests\Api\V1\Shipments;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreShipmentRequest extends FormRequest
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
        $rawCourierId = $this->input('courier_id');
        $courierId = is_int($rawCourierId) || (is_string($rawCourierId) && ctype_digit($rawCourierId))
            ? (int) $rawCourierId
            : null;

        return [
            'sender_id' => [
                'required',
                'integer',
                Rule::exists('senders', 'id')->where('user_id', $userId),
            ],
            'recipient_id' => [
                'nullable',
                'integer',
                Rule::exists('recipients', 'id')->where('user_id', $userId),
            ],
            'save_new_recipient' => ['sometimes', 'boolean'],
            'recipient' => ['required_without:recipient_id', 'array'],
            'recipient.name' => ['required_with:recipient', 'string', 'min:2', 'max:160'],
            'recipient.phone' => ['required_with:recipient', 'string', 'min:6', 'max:40'],
            'recipient.address' => ['required_with:recipient', 'string', 'min:5', 'max:1000'],
            'recipient.province' => ['required_with:recipient', 'string', 'min:2', 'max:120'],
            'recipient.city' => ['required_with:recipient', 'string', 'min:2', 'max:120'],
            'recipient.district' => ['required_with:recipient', 'string', 'min:2', 'max:120'],
            'recipient.subdistrict' => ['nullable', 'string', 'max:120'],
            'recipient.postal_code' => ['required_with:recipient', 'string', 'min:4', 'max:20'],
            'courier_id' => [
                'required',
                'integer',
                Rule::exists('couriers', 'id')->where('user_id', $userId),
            ],
            'courier_service_id' => [
                'nullable',
                'integer',
                Rule::exists('courier_services', 'id')->where(function ($query) use ($courierId): void {
                    if ($courierId !== null && $courierId > 0) {
                        $query->where('courier_id', $courierId);
                    } else {
                        $query->whereRaw('1 = 0');
                    }
                }),
            ],
            'weight' => ['required', 'numeric', 'gt:0', 'max:100000'],
            'package_type' => ['required', 'string', 'min:2', 'max:60'],
            'dimensions' => ['nullable', 'array'],
            'dimensions.length_cm' => ['nullable', 'numeric', 'gt:0', 'max:10000'],
            'dimensions.width_cm' => ['nullable', 'numeric', 'gt:0', 'max:10000'],
            'dimensions.height_cm' => ['nullable', 'numeric', 'gt:0', 'max:10000'],
            'shipping_cost' => ['nullable', 'numeric', 'min:0', 'max:999999999.99'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.item_name' => ['required', 'string', 'min:1', 'max:200'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'issue_now' => ['sometimes', 'boolean'],
        ];
    }
}
