<?php

namespace App\Services\Shipments;

use App\Enums\ShipmentStatus;
use App\Exceptions\DomainRuleException;
use App\Models\Courier;
use App\Models\CourierService;
use App\Models\Recipient;
use App\Models\Sender;
use App\Models\Shipment;
use App\Models\ShipmentEvent;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class ShipmentService
{
    public function __construct(
        private readonly TrackingNumberGenerator $trackingNumberGenerator,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForUser(User $user, array $filters = []): LengthAwarePaginator
    {
        $perPage = max(1, min((int) ($filters['per_page'] ?? 15), 50));

        $query = $user->shipments()
            ->with('items')
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        if ($search !== '') {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $term = '%'.$escaped.'%';
            $query->where(function ($builder) use ($term): void {
                $builder
                    ->where('tracking_number', 'ilike', $term)
                    ->orWhere('recipient_name', 'ilike', $term)
                    ->orWhere('recipient_phone', 'ilike', $term)
                    ->orWhereHas('items', function ($itemQuery) use ($term): void {
                        $itemQuery->where('item_name', 'ilike', $term);
                    });
            });
        }

        if (! empty($filters['status']) && in_array($filters['status'], ShipmentStatus::values(), true)) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['courier_id'])) {
            $query->where('courier_id', (int) $filters['courier_id']);
        }

        if (! empty($filters['date_from'])) {
            $query->whereDate('created_at', '>=', (string) $filters['date_from']);
        }

        if (! empty($filters['date_to'])) {
            $query->whereDate('created_at', '<=', (string) $filters['date_to']);
        }

        return $query->paginate($perPage);
    }

    /**
     * @return array<string, mixed>
     */
    public function summaryForUser(User $user): array
    {
        $grouped = $user->shipments()
            ->selectRaw('status, COUNT(*) as aggregate_count')
            ->groupBy('status')
            ->pluck('aggregate_count', 'status');

        $counts = [];
        $total = 0;
        foreach (ShipmentStatus::cases() as $status) {
            $count = (int) ($grouped[$status->value] ?? 0);
            $counts[$status->value] = $count;
            $total += $count;
        }

        $recent = $user->shipments()
            ->with('items')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        return [
            'counts' => array_merge(['total' => $total], $counts),
            'directory' => [
                'senders_count' => $user->senders()->count(),
                'has_default_sender' => $user->senders()->where('is_default', true)->exists(),
                'recipients_count' => $user->recipients()->count(),
                'active_couriers_count' => $user->couriers()->where('is_active', true)->count(),
            ],
            'recent_shipments' => $recent,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(User $user, array $data): Shipment
    {
        return DB::transaction(function () use ($user, $data): Shipment {
            [$sender, $recipient, $recipientSnapshot, $courier, $service] = $this->resolveRelationsAndSnapshots(
                $user,
                $data,
                requireActiveCourier: true,
            );

            $shipment = $user->shipments()->create([
                'sender_id' => $sender->id,
                'recipient_id' => $recipient?->id,
                'courier_id' => $courier->id,
                'courier_service_id' => $service?->id,
                'tracking_number' => null,
                'sender_snapshot' => $sender->toSnapshot(),
                'recipient_snapshot' => $recipientSnapshot,
                'recipient_name' => $recipientSnapshot['name'],
                'recipient_phone' => $recipientSnapshot['phone'],
                'service_snapshot' => $this->buildServiceSnapshot($courier, $service),
                'weight' => $data['weight'],
                'package_type' => $data['package_type'],
                'dimensions' => $this->normalizeDimensions($data['dimensions'] ?? null),
                'shipping_cost' => $data['shipping_cost'] ?? null,
                'status' => ShipmentStatus::Draft,
                'notes' => $data['notes'] ?? null,
            ]);

            $this->syncItems($shipment, $data['items']);
            $this->recordEvent($shipment, $user, null, ShipmentStatus::Draft, 'Draft shipment created.');

            if (! empty($data['issue_now'])) {
                $shipment = $this->issueLocked($user, $shipment);
            }

            return $shipment->load(['items', 'events']);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateDraft(User $user, Shipment $shipment, array $data): Shipment
    {
        return DB::transaction(function () use ($user, $shipment, $data): Shipment {
            $locked = Shipment::query()->whereKey($shipment->id)->lockForUpdate()->firstOrFail();

            if (! $locked->status->canEditDraft()) {
                throw new DomainRuleException(
                    'Issued or cancelled shipments cannot be edited. Cancel and create a new shipment to change label details.',
                    422,
                );
            }

            [$sender, $recipient, $recipientSnapshot, $courier, $service] = $this->resolveRelationsAndSnapshots(
                $user,
                $data,
                requireActiveCourier: false,
            );

            if ((int) $courier->id !== (int) $locked->courier_id && ! $courier->is_active) {
                throw new DomainRuleException('Selected courier is inactive.', 422);
            }

            if ($service !== null && (int) $service->id !== (int) $locked->courier_service_id && ! $service->is_active) {
                throw new DomainRuleException('Selected courier service is inactive.', 422);
            }

            $locked->update([
                'sender_id' => $sender->id,
                'recipient_id' => $recipient?->id,
                'courier_id' => $courier->id,
                'courier_service_id' => $service?->id,
                'sender_snapshot' => $sender->toSnapshot(),
                'recipient_snapshot' => $recipientSnapshot,
                'recipient_name' => $recipientSnapshot['name'],
                'recipient_phone' => $recipientSnapshot['phone'],
                'service_snapshot' => $this->buildServiceSnapshot($courier, $service),
                'weight' => $data['weight'],
                'package_type' => $data['package_type'],
                'dimensions' => $this->normalizeDimensions($data['dimensions'] ?? null),
                'shipping_cost' => $data['shipping_cost'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            $this->syncItems($locked, $data['items']);

            return $locked->refresh()->load(['items', 'events']);
        });
    }

    public function deleteDraft(Shipment $shipment): void
    {
        DB::transaction(function () use ($shipment): void {
            $locked = Shipment::query()->whereKey($shipment->id)->lockForUpdate()->firstOrFail();

            if (! $locked->status->canDeleteDraft() || $locked->tracking_number !== null) {
                throw new DomainRuleException(
                    'Only unissued draft shipments can be deleted.',
                    422,
                );
            }

            $locked->delete();
        });
    }

    public function issue(User $user, Shipment $shipment): Shipment
    {
        return DB::transaction(function () use ($user, $shipment): Shipment {
            $locked = Shipment::query()->whereKey($shipment->id)->lockForUpdate()->firstOrFail();

            return $this->issueLocked($user, $locked)->load(['items', 'events']);
        });
    }

    public function transitionStatus(
        User $user,
        Shipment $shipment,
        ShipmentStatus $targetStatus,
        ?string $note = null,
    ): Shipment {
        return DB::transaction(function () use ($user, $shipment, $targetStatus, $note): Shipment {
            $locked = Shipment::query()->whereKey($shipment->id)->lockForUpdate()->firstOrFail();
            $fromStatus = $locked->status;

            if (! in_array($targetStatus, $fromStatus->allowedOperationalTargets(), true)) {
                throw new DomainRuleException(
                    "Transition from '{$fromStatus->value}' to '{$targetStatus->value}' is not allowed.",
                    422,
                );
            }

            $locked->update([
                'status' => $targetStatus,
            ]);

            $description = $note && trim($note) !== ''
                ? trim($note)
                : "Status updated from {$fromStatus->value} to {$targetStatus->value}.";

            $this->recordEvent($locked, $user, $fromStatus, $targetStatus, $description);

            return $locked->refresh()->load(['items', 'events']);
        });
    }

    public function cancel(User $user, Shipment $shipment, string $reason): Shipment
    {
        return DB::transaction(function () use ($user, $shipment, $reason): Shipment {
            $locked = Shipment::query()->whereKey($shipment->id)->lockForUpdate()->firstOrFail();
            $fromStatus = $locked->status;

            if (! $fromStatus->canCancel()) {
                throw new DomainRuleException(
                    "Shipments in '{$fromStatus->value}' status cannot be cancelled.",
                    422,
                );
            }

            $cleanReason = trim($reason);

            $locked->update([
                'status' => ShipmentStatus::Cancelled,
                'cancelled_at' => now(),
                'cancellation_reason' => $cleanReason,
            ]);

            $this->recordEvent(
                $locked,
                $user,
                $fromStatus,
                ShipmentStatus::Cancelled,
                "Shipment cancelled: {$cleanReason}",
            );

            return $locked->refresh()->load(['items', 'events']);
        });
    }

    private function issueLocked(User $user, Shipment $locked): Shipment
    {
        if (! $locked->status->canIssue() || $locked->tracking_number !== null) {
            throw new DomainRuleException('Only draft shipments can be issued.', 422);
        }

        $locked->loadMissing(['courier', 'courierService']);

        if ($locked->courier && ! $locked->courier->is_active) {
            throw new DomainRuleException('Cannot issue shipment for an inactive courier.', 422);
        }

        if ($locked->courierService && ! $locked->courierService->is_active) {
            throw new DomainRuleException('Cannot issue shipment for an inactive courier service.', 422);
        }

        $now = now();
        $trackingNumber = $this->trackingNumberGenerator->generate($now);

        $locked->update([
            'tracking_number' => $trackingNumber,
            'status' => ShipmentStatus::ReadyToPrint,
            'issued_at' => $now,
        ]);

        $this->recordEvent(
            $locked,
            $user,
            ShipmentStatus::Draft,
            ShipmentStatus::ReadyToPrint,
            "Issued internal tracking number {$trackingNumber}.",
        );

        return $locked->refresh();
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{0: Sender, 1: ?Recipient, 2: array<string, mixed>, 3: Courier, 4: ?CourierService}
     */
    private function resolveRelationsAndSnapshots(
        User $user,
        array $data,
        bool $requireActiveCourier,
    ): array {
        /** @var Sender $sender */
        $sender = $user->senders()->findOrFail($data['sender_id']);

        /** @var Courier $courier */
        $courier = $user->couriers()->findOrFail($data['courier_id']);
        if ($requireActiveCourier && ! $courier->is_active) {
            throw new DomainRuleException('Selected courier is inactive.', 422);
        }

        $service = null;
        if (! empty($data['courier_service_id'])) {
            /** @var CourierService|null $service */
            $service = $courier->services()->find($data['courier_service_id']);
            if (! $service) {
                throw new DomainRuleException('Selected service does not belong to the chosen courier.', 422);
            }
            if ($requireActiveCourier && ! $service->is_active) {
                throw new DomainRuleException('Selected courier service is inactive.', 422);
            }
        }

        $recipient = null;
        $recipientInput = $data['recipient'] ?? null;

        if (! empty($data['recipient_id'])) {
            /** @var Recipient $recipient */
            $recipient = $user->recipients()->findOrFail($data['recipient_id']);
        }

        if (is_array($recipientInput)) {
            if ($recipient === null && ! empty($data['save_new_recipient'])) {
                $recipient = $user->recipients()->create([
                    'name' => $recipientInput['name'],
                    'phone' => $recipientInput['phone'],
                    'address' => $recipientInput['address'],
                    'province' => $recipientInput['province'],
                    'city' => $recipientInput['city'],
                    'district' => $recipientInput['district'],
                    'subdistrict' => $recipientInput['subdistrict'] ?? null,
                    'postal_code' => $recipientInput['postal_code'],
                ]);
            }

            $recipientSnapshot = [
                'id' => $recipient?->id,
                'name' => $recipientInput['name'],
                'phone' => $recipientInput['phone'],
                'address' => $recipientInput['address'],
                'province' => $recipientInput['province'],
                'city' => $recipientInput['city'],
                'district' => $recipientInput['district'],
                'subdistrict' => $recipientInput['subdistrict'] ?? null,
                'postal_code' => $recipientInput['postal_code'],
            ];
        } elseif ($recipient !== null) {
            $recipientSnapshot = $recipient->toSnapshot();
        } else {
            throw new DomainRuleException('Recipient details are required.', 422);
        }

        return [$sender, $recipient, $recipientSnapshot, $courier, $service];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildServiceSnapshot(Courier $courier, ?CourierService $service): array
    {
        return [
            'courier_id' => $courier->id,
            'courier_name' => $courier->name,
            'courier_code' => $courier->code,
            'service_id' => $service?->id,
            'service_name' => $service?->name,
            'service_code' => $service?->code,
        ];
    }

    /**
     * @param  array<string, mixed>|null  $dimensions
     * @return array<string, float>|null
     */
    private function normalizeDimensions(?array $dimensions): ?array
    {
        if ($dimensions === null) {
            return null;
        }

        $length = isset($dimensions['length_cm']) && $dimensions['length_cm'] !== '' ? (float) $dimensions['length_cm'] : null;
        $width = isset($dimensions['width_cm']) && $dimensions['width_cm'] !== '' ? (float) $dimensions['width_cm'] : null;
        $height = isset($dimensions['height_cm']) && $dimensions['height_cm'] !== '' ? (float) $dimensions['height_cm'] : null;

        if ($length === null && $width === null && $height === null) {
            return null;
        }

        return array_filter([
            'length_cm' => $length,
            'width_cm' => $width,
            'height_cm' => $height,
        ], static fn ($value): bool => $value !== null);
    }

    /**
     * @param  list<array{item_name: string, quantity: int}>  $items
     */
    private function syncItems(Shipment $shipment, array $items): void
    {
        $shipment->items()->delete();
        foreach ($items as $item) {
            $shipment->items()->create([
                'item_name' => trim((string) $item['item_name']),
                'quantity' => (int) $item['quantity'],
            ]);
        }
    }

    private function recordEvent(
        Shipment $shipment,
        User $user,
        ?ShipmentStatus $fromStatus,
        ShipmentStatus $toStatus,
        string $description,
    ): ShipmentEvent {
        return $shipment->events()->create([
            'user_id' => $user->id,
            'from_status' => $fromStatus?->value,
            'to_status' => $toStatus->value,
            'description' => $description,
            'created_at' => now(),
        ]);
    }
}
