<?php

namespace App\Services\Printing;

use App\Enums\ShipmentStatus;
use App\Exceptions\DomainRuleException;
use App\Models\PrintLog;
use App\Models\Shipment;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class PrintLogService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateForUser(User $user, array $filters = []): LengthAwarePaginator
    {
        $perPage = max(1, min((int) ($filters['per_page'] ?? 15), 50));

        $query = $user->printLogs()
            ->with('shipment:id,tracking_number,recipient_name,status');

        if (! empty($filters['shipment_id'])) {
            $query->where('shipment_id', (int) $filters['shipment_id']);
        }

        if (! empty($filters['paper_size'])) {
            $query->where('paper_size', (string) $filters['paper_size']);
        }

        if (! empty($filters['print_method'])) {
            $query->where('print_method', (string) $filters['print_method']);
        }

        return $query->paginate($perPage);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function record(User $user, Shipment $shipment, array $data): PrintLog
    {
        if ($shipment->user_id !== $user->id) {
            throw new DomainRuleException('This action is unauthorized.', 403);
        }

        if ($shipment->status === ShipmentStatus::Draft || ! $shipment->tracking_number) {
            throw new DomainRuleException('Cannot record print history for an unissued draft shipment.', 422);
        }

        if ($shipment->status === ShipmentStatus::Cancelled) {
            throw new DomainRuleException('Cannot record print history for a cancelled shipment.', 422);
        }

        $log = PrintLog::query()->create([
            'shipment_id' => $shipment->id,
            'user_id' => $user->id,
            'copies' => (int) ($data['copies'] ?? 1),
            'paper_size' => (string) $data['paper_size'],
            'print_method' => (string) $data['print_method'],
            'result' => (string) $data['result'],
            'created_at' => now(),
        ]);

        return $log->load('shipment:id,tracking_number,recipient_name,status');
    }

    /**
     * @param  Collection<int, Shipment>  $shipments
     */
    public function recordBulk(
        User $user,
        Collection $shipments,
        string $paperSize,
        int $copies,
        string $printMethod,
        string $result,
    ): void {
        DB::transaction(function () use ($user, $shipments, $paperSize, $copies, $printMethod, $result): void {
            $now = now();
            foreach ($shipments as $shipment) {
                PrintLog::query()->create([
                    'shipment_id' => $shipment->id,
                    'user_id' => $user->id,
                    'copies' => $copies,
                    'paper_size' => $paperSize,
                    'print_method' => $printMethod,
                    'result' => $result,
                    'created_at' => $now,
                ]);
            }
        });
    }
}
