<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PrintLogResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'shipment_id' => $this->shipment_id,
            'tracking_number' => $this->whenLoaded('shipment', fn () => $this->shipment?->tracking_number),
            'recipient_name' => $this->whenLoaded('shipment', fn () => $this->shipment?->recipient_name),
            'shipment_status' => $this->whenLoaded('shipment', fn () => $this->shipment?->status?->value),
            'copies' => (int) $this->copies,
            'paper_size' => $this->paper_size,
            'print_method' => $this->print_method,
            'result' => $this->result,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
