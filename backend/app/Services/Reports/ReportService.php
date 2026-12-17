<?php

namespace App\Services\Reports;

use App\Enums\ShipmentStatus;
use App\Models\PrintLog;
use App\Models\Shipment;
use App\Models\ShipmentEvent;
use App\Models\User;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

class ReportService
{
    public const COST_NOTICE = 'User-entered shipping-cost records only. Not live courier quotations.';

    public const COST_NOTICE_ID = 'Catatan ongkos kirim input pengguna saja. Bukan tarif resmi kurir secara langsung.';

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function getSummary(User $user, array $filters = []): array
    {
        $locale = ($filters['locale'] ?? 'en') === 'id' ? 'id' : 'en';
        $baseQuery = $this->applyFilters($user->shipments()->getQuery(), $filters);

        $groupedStatuses = (clone $baseQuery)
            ->selectRaw('status, COUNT(*) as aggregate_count')
            ->groupBy('status')
            ->pluck('aggregate_count', 'status');

        $statusCounts = [];
        $total = 0;
        foreach (ShipmentStatus::cases() as $status) {
            $count = (int) ($groupedStatuses[$status->value] ?? 0);
            $statusCounts[$status->value] = $count;
            $total += $count;
        }

        $issuedCount = (clone $baseQuery)->whereNotNull('tracking_number')->count();

        $activeAgg = (clone $baseQuery)
            ->where('status', '!=', ShipmentStatus::Cancelled->value)
            ->selectRaw('COALESCE(SUM(weight), 0) as total_weight, COALESCE(SUM(COALESCE(shipping_cost, 0)), 0) as total_cost')
            ->first();

        $allWeight = (float) ((clone $baseQuery)->selectRaw('COALESCE(SUM(weight), 0) as total_weight')->value('total_weight') ?? 0);

        $matchingShipmentIds = (clone $baseQuery)->select('id');
        $printAgg = PrintLog::query()
            ->where('user_id', $user->id)
            ->whereIn('shipment_id', $matchingShipmentIds)
            ->selectRaw('COUNT(*) as requests_count, COALESCE(SUM(copies), 0) as copies_count')
            ->first();

        $byDateRows = (clone $baseQuery)
            ->selectRaw('
                CAST(created_at AS DATE) as report_date,
                COUNT(*) as shipments_count,
                SUM(CASE WHEN tracking_number IS NOT NULL THEN 1 ELSE 0 END) as issued_count,
                COALESCE(SUM(CASE WHEN status != ? THEN weight ELSE 0 END), 0) as total_weight_kg,
                COALESCE(SUM(CASE WHEN status != ? THEN COALESCE(shipping_cost, 0) ELSE 0 END), 0) as recorded_shipping_cost
            ', [ShipmentStatus::Cancelled->value, ShipmentStatus::Cancelled->value])
            ->groupByRaw('CAST(created_at AS DATE)')
            ->orderBy('report_date')
            ->get();

        $byDate = $byDateRows->map(static fn ($row): array => [
            'date' => (string) $row->report_date,
            'shipments_count' => (int) $row->shipments_count,
            'issued_count' => (int) $row->issued_count,
            'total_weight_kg' => round((float) $row->total_weight_kg, 3),
            'recorded_shipping_cost' => round((float) $row->recorded_shipping_cost, 2),
        ])->values()->all();

        $byCourierRows = (clone $baseQuery)
            ->selectRaw("
                courier_id,
                COALESCE(MAX(service_snapshot->>'courier_name'), 'Configured Courier') as courier_name,
                COALESCE(MAX(service_snapshot->>'courier_code'), 'N/A') as courier_code,
                COUNT(*) as shipments_count,
                COALESCE(SUM(CASE WHEN status != ? THEN weight ELSE 0 END), 0) as total_weight_kg,
                COALESCE(SUM(CASE WHEN status != ? THEN COALESCE(shipping_cost, 0) ELSE 0 END), 0) as recorded_shipping_cost
            ", [ShipmentStatus::Cancelled->value, ShipmentStatus::Cancelled->value])
            ->groupBy('courier_id')
            ->orderByDesc('shipments_count')
            ->get();

        $byCourier = $byCourierRows->map(static fn ($row): array => [
            'courier_id' => (int) $row->courier_id,
            'courier_name' => (string) $row->courier_name,
            'courier_code' => (string) $row->courier_code,
            'shipments_count' => (int) $row->shipments_count,
            'share_percent' => $total > 0 ? round(((int) $row->shipments_count / $total) * 100, 1) : 0.0,
            'total_weight_kg' => round((float) $row->total_weight_kg, 3),
            'recorded_shipping_cost' => round((float) $row->recorded_shipping_cost, 2),
        ])->values()->all();

        $recentEvents = ShipmentEvent::query()
            ->where('user_id', $user->id)
            ->whereIn('shipment_id', (clone $baseQuery)->select('id'))
            ->with('shipment:id,tracking_number,recipient_name,status')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get()
            ->map(static fn (ShipmentEvent $event): array => [
                'id' => $event->id,
                'shipment_id' => $event->shipment_id,
                'tracking_number' => $event->shipment?->tracking_number,
                'recipient_name' => $event->shipment?->recipient_name,
                'from_status' => $event->from_status,
                'to_status' => $event->to_status,
                'description' => $event->description,
                'created_at' => $event->created_at?->toIso8601String(),
            ])->all();

        $recentPrints = PrintLog::query()
            ->where('user_id', $user->id)
            ->whereIn('shipment_id', (clone $baseQuery)->select('id'))
            ->with('shipment:id,tracking_number,recipient_name,status')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(6)
            ->get()
            ->map(static fn (PrintLog $log): array => [
                'id' => $log->id,
                'shipment_id' => $log->shipment_id,
                'tracking_number' => $log->shipment?->tracking_number,
                'recipient_name' => $log->shipment?->recipient_name,
                'copies' => (int) $log->copies,
                'paper_size' => $log->paper_size,
                'print_method' => $log->print_method,
                'result' => $log->result,
                'created_at' => $log->created_at?->toIso8601String(),
            ])->all();

        return [
            'totals' => array_merge([
                'total' => $total,
                'issued' => $issuedCount,
                'active_weight_kg' => round((float) ($activeAgg->total_weight ?? 0), 3),
                'all_weight_kg' => round($allWeight, 3),
                'recorded_shipping_cost' => round((float) ($activeAgg->total_cost ?? 0), 2),
                'cost_notice' => $locale === 'id' ? self::COST_NOTICE_ID : self::COST_NOTICE,
                'print_requests_count' => (int) ($printAgg->requests_count ?? 0),
                'printed_copies_count' => (int) ($printAgg->copies_count ?? 0),
            ], $statusCounts),
            'by_date' => $byDate,
            'by_courier' => $byCourier,
            'recent_activity' => [
                'events' => $recentEvents,
                'print_logs' => $recentPrints,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginateShipments(User $user, array $filters = []): LengthAwarePaginator
    {
        $perPage = max(1, min((int) ($filters['per_page'] ?? 15), 100));

        return $this->applyFilters($user->shipments()->getQuery(), $filters)
            ->with('items')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function generateCsv(User $user, array $filters = []): string
    {
        $locale = ($filters['locale'] ?? 'en') === 'id' ? 'id' : 'en';
        $shipments = $this->applyFilters($user->shipments()->getQuery(), $filters)
            ->with('items')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->lazy(250);

        $stream = fopen('php://temp', 'r+');
        fwrite($stream, "\xEF\xBB\xBF");

        fputcsv($stream, $locale === 'id' ? [
            'Nomor Resi Internal',
            'ID Catatan',
            'Status',
            'Dibuat Pada',
            'Diterbitkan Pada',
            'Nama Pengirim',
            'Kota Pengirim',
            'Nama Penerima',
            'Telepon Penerima',
            'Kota Penerima',
            'Provinsi Penerima',
            'Kode Pos',
            'Nama Kurir',
            'Kode Kurir',
            'Nama Layanan',
            'Jenis Paket',
            'Berat (kg)',
            'Ringkasan Barang',
            'Total Qty Barang',
            'Ongkos Kirim Tercatat (Input Pengguna)',
            'Catatan',
        ] : [
            'Tracking Number',
            'Record ID',
            'Status',
            'Created At',
            'Issued At',
            'Sender Name',
            'Sender City',
            'Recipient Name',
            'Recipient Phone',
            'Recipient City',
            'Recipient Province',
            'Postal Code',
            'Courier Name',
            'Courier Code',
            'Service Name',
            'Package Type',
            'Weight (kg)',
            'Items Summary',
            'Total Item Qty',
            'Recorded Shipping Cost (User-Entered)',
            'Notes',
        ]);

        foreach ($shipments as $shipment) {
            /** @var Shipment $shipment */
            $sender = $shipment->sender_snapshot ?? [];
            $recipient = $shipment->recipient_snapshot ?? [];
            $service = $shipment->service_snapshot ?? [];
            $itemsSummary = $shipment->items
                ->map(static fn ($item): string => "{$item->item_name} (x{$item->quantity})")
                ->implode('; ');
            $totalQty = $shipment->items->sum('quantity');

            fputcsv($stream, [
                $this->sanitizeCsvCell($shipment->tracking_number ?? 'UNISSUED-DRAFT'),
                $shipment->id,
                $shipment->status->value,
                $shipment->created_at?->toIso8601String() ?? '',
                $shipment->issued_at?->toIso8601String() ?? '',
                $this->sanitizeCsvCell((string) ($sender['name'] ?? '')),
                $this->sanitizeCsvCell((string) ($sender['city'] ?? '')),
                $this->sanitizeCsvCell((string) ($recipient['name'] ?? '')),
                $this->sanitizeCsvCell((string) ($recipient['phone'] ?? '')),
                $this->sanitizeCsvCell((string) ($recipient['city'] ?? '')),
                $this->sanitizeCsvCell((string) ($recipient['province'] ?? '')),
                $this->sanitizeCsvCell((string) ($recipient['postal_code'] ?? '')),
                $this->sanitizeCsvCell((string) ($service['courier_name'] ?? '')),
                $this->sanitizeCsvCell((string) ($service['courier_code'] ?? '')),
                $this->sanitizeCsvCell((string) ($service['service_name'] ?? '')),
                $this->sanitizeCsvCell((string) $shipment->package_type),
                number_format((float) $shipment->weight, 3, '.', ''),
                $this->sanitizeCsvCell($itemsSummary),
                $totalQty,
                $shipment->shipping_cost !== null ? number_format((float) $shipment->shipping_cost, 2, '.', '') : '',
                $this->sanitizeCsvCell((string) ($shipment->notes ?? '')),
            ]);
        }

        rewind($stream);
        $csv = stream_get_contents($stream);
        fclose($stream);

        return is_string($csv) ? $csv : '';
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function generatePdf(User $user, array $filters = []): string
    {
        $locale = ($filters['locale'] ?? 'en') === 'id' ? 'id' : 'en';
        $summary = $this->getSummary($user, $filters);
        $shipments = $this->applyFilters($user->shipments()->getQuery(), $filters)
            ->with('items')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(500)
            ->get();

        $html = view('reports.shipments-pdf', [
            'operator' => $user,
            'filters' => $filters,
            'summary' => $summary,
            'shipments' => $shipments,
            'generatedAt' => now()->format('Y-m-d H:i:s'),
            'locale' => $locale,
        ])->render();

        $options = new Options;
        $options->set('isRemoteEnabled', false);
        $options->set('isHtml5ParserEnabled', true);
        $options->set('defaultFont', 'Helvetica');

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html, 'UTF-8');
        $dompdf->setPaper([0.0, 0.0, 297.0 * 72.0 / 25.4, 210.0 * 72.0 / 25.4], 'portrait');
        $dompdf->render();

        return $dompdf->output();
    }

    /**
     * @param  Builder<Shipment>  $query
     * @param  array<string, mixed>  $filters
     * @return Builder<Shipment>
     */
    private function applyFilters(Builder $query, array $filters): Builder
    {
        if (! empty($filters['date_from'])) {
            $query->whereDate('created_at', '>=', (string) $filters['date_from']);
        }

        if (! empty($filters['date_to'])) {
            $query->whereDate('created_at', '<=', (string) $filters['date_to']);
        }

        if (! empty($filters['status']) && in_array($filters['status'], ShipmentStatus::values(), true)) {
            $query->where('status', (string) $filters['status']);
        }

        if (! empty($filters['courier_id'])) {
            $query->where('courier_id', (int) $filters['courier_id']);
        }

        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        if ($search !== '') {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $term = '%'.$escaped.'%';
            $query->where(function (Builder $builder) use ($term): void {
                $builder
                    ->where('tracking_number', 'ilike', $term)
                    ->orWhere('recipient_name', 'ilike', $term)
                    ->orWhere('recipient_phone', 'ilike', $term)
                    ->orWhereHas('items', function (Builder $itemQuery) use ($term): void {
                        $itemQuery->where('item_name', 'ilike', $term);
                    });
            });
        }

        return $query;
    }

    private function sanitizeCsvCell(string $value): string
    {
        // Prevent spreadsheet formula execution when exported CSV is opened in Excel.
        $trimmed = ltrim($value, ' ');
        if (
            $value !== '' && (
                in_array($value[0], ['=', '+', '-', '@', "\t", "\r", "\n"], true)
                || ($trimmed !== '' && in_array($trimmed[0], ['=', '+', '-', '@', "\t", "\r", "\n"], true))
            )
        ) {
            return "'".$value;
        }

        return $value;
    }
}
