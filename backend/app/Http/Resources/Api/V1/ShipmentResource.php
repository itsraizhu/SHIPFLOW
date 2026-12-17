<?php

namespace App\Http\Resources\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ShipmentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sender_id' => $this->sender_id,
            'recipient_id' => $this->recipient_id,
            'courier_id' => $this->courier_id,
            'courier_service_id' => $this->courier_service_id,
            'tracking_number' => $this->tracking_number,
            'sender_snapshot' => $this->sender_snapshot,
            'recipient_snapshot' => $this->recipient_snapshot,
            'service_snapshot' => $this->service_snapshot,
            'weight' => (float) $this->weight,
            'package_type' => $this->package_type,
            'dimensions' => $this->dimensions,
            'shipping_cost' => $this->shipping_cost !== null ? (float) $this->shipping_cost : null,
            'status' => $this->status?->value ?? (string) $this->status,
            'issued_at' => $this->issued_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancellation_reason' => $this->cancellation_reason,
            'notes' => $this->notes,
            'items' => ShipmentItemResource::collection($this->whenLoaded('items')),
            'events' => ShipmentEventResource::collection($this->whenLoaded('events')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
