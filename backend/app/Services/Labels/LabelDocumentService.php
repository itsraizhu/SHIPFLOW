<?php

namespace App\Services\Labels;

use App\Enums\ShipmentStatus;
use App\Exceptions\DomainRuleException;
use App\Models\Shipment;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Support\Str;

class LabelDocumentService
{
    public const PAPER_THERMAL = '100x150mm';

    public const PAPER_A4 = 'A4';

    public const INTERNAL_NOTICE = 'INTERNAL SHIPFLOW LABEL - NOT AN OFFICIAL COURIER WAYBILL';

    public const INTERNAL_NOTICE_ID = 'LABEL INTERNAL SHIPFLOW - BUKAN RESI RESMI KURIR';

    public function __construct(
        private readonly BarcodeGeneratorService $barcodeGenerator,
        private readonly QrCodeGeneratorService $qrCodeGenerator,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function buildPreviewPayload(
        Shipment $shipment,
        string $paperSize = self::PAPER_THERMAL,
        int $copies = 1,
        string $locale = 'en',
    ): array {
        $this->assertPrintable($shipment);
        $shipment->loadMissing('items');

        $copies = max(1, min($copies, 20));
        $normalizedLocale = $locale === 'id' ? 'id' : 'en';
        $label = $this->buildLabelViewModel($shipment, $normalizedLocale);
        $html = view('labels.document', [
            'labels' => array_fill(0, $copies, $label),
            'paperSize' => $paperSize,
            'isBrowserPrint' => true,
            'locale' => $normalizedLocale,
        ])->render();

        return [
            'shipment_id' => $shipment->id,
            'tracking_number' => $shipment->tracking_number,
            'paper_size' => $paperSize,
            'copies' => $copies,
            'locale' => $normalizedLocale,
            'notice' => $normalizedLocale === 'id' ? self::INTERNAL_NOTICE_ID : self::INTERNAL_NOTICE,
            'qr_payload' => $label['qr_payload'],
            'barcode_png_data_uri' => $label['barcode_png_data_uri'],
            'qr_png_data_uri' => $label['qr_png_data_uri'],
            'label_data' => [
                'courier_name' => $label['courier_name'],
                'courier_code' => $label['courier_code'],
                'service_name' => $label['service_name'],
                'service_code' => $label['service_code'],
                'issue_date' => $label['issue_date'],
                'weight_label' => $label['weight_label'],
                'package_type' => $label['package_type'],
                'dimensions_label' => $label['dimensions_label'],
                'sender' => $label['sender'],
                'recipient' => $label['recipient'],
                'items_summary' => $label['items_summary'],
                'remaining_items_count' => $label['remaining_items_count'],
                'notes' => $label['notes'],
            ],
            'html_preview' => $html,
        ];
    }

    /**
     * @param  list<Shipment>  $shipments
     */
    public function renderPdf(
        array $shipments,
        string $paperSize = self::PAPER_THERMAL,
        int $copies = 1,
        string $locale = 'en',
    ): string {
        $copies = max(1, min($copies, 20));
        $normalizedLocale = $locale === 'id' ? 'id' : 'en';
        $expandedLabels = [];

        foreach ($shipments as $shipment) {
            $this->assertPrintable($shipment);
            $shipment->loadMissing('items');
            $viewModel = $this->buildLabelViewModel($shipment, $normalizedLocale);

            for ($copy = 0; $copy < $copies; $copy++) {
                $expandedLabels[] = $viewModel;
            }
        }

        $html = view('labels.document', [
            'labels' => $expandedLabels,
            'paperSize' => $paperSize,
            'isBrowserPrint' => false,
            'locale' => $normalizedLocale,
        ])->render();

        $options = new Options;
        $options->set('isRemoteEnabled', false);
        $options->set('isHtml5ParserEnabled', true);
        $options->set('defaultFont', 'Helvetica');
        $options->set('dpi', 96);

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html, 'UTF-8');

        if ($paperSize === self::PAPER_A4) {
            $dompdf->setPaper([0.0, 0.0, 210.0 * 72.0 / 25.4, 297.0 * 72.0 / 25.4], 'portrait');
        } else {
            $dompdf->setPaper([0.0, 0.0, 100.0 * 72.0 / 25.4, 150.0 * 72.0 / 25.4], 'portrait');
        }

        $dompdf->render();

        return $dompdf->output();
    }

    public function assertPrintable(Shipment $shipment): void
    {
        if ($shipment->status === ShipmentStatus::Draft || ! $shipment->tracking_number) {
            throw new DomainRuleException(
                'Issue an internal tracking number before generating or printing a shipping label.',
                422,
            );
        }

        if ($shipment->status === ShipmentStatus::Cancelled) {
            throw new DomainRuleException(
                'Cancelled shipments cannot generate printable labels.',
                422,
            );
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function buildLabelViewModel(Shipment $shipment, string $locale = 'en'): array
    {
        $trackingNumber = (string) $shipment->tracking_number;
        $barcodeDataUri = $this->barcodeGenerator->generateCode128PngDataUri($trackingNumber);
        $qr = $this->qrCodeGenerator->generateForShipment($shipment);

        $sender = $shipment->sender_snapshot ?? [];
        $recipient = $shipment->recipient_snapshot ?? [];
        $service = $shipment->service_snapshot ?? [];

        $allItems = $shipment->items->map(static fn ($item): string => "{$item->item_name} (x{$item->quantity})")->all();
        $visibleItems = array_slice($allItems, 0, 3);
        $remainingCount = max(0, count($allItems) - count($visibleItems));

        $dimensionsLabel = null;
        if (is_array($shipment->dimensions) && $shipment->dimensions !== []) {
            $l = $shipment->dimensions['length_cm'] ?? '-';
            $w = $shipment->dimensions['width_cm'] ?? '-';
            $h = $shipment->dimensions['height_cm'] ?? '-';
            $dimensionsLabel = "{$l} x {$w} x {$h} cm";
        }

        return [
            'tracking_number' => $trackingNumber,
            'barcode_png_data_uri' => $barcodeDataUri,
            'qr_png_data_uri' => $qr['data_uri'],
            'qr_payload' => $qr['payload'],
            'courier_name' => Str::limit((string) ($service['courier_name'] ?? 'Internal'), 32),
            'courier_code' => strtoupper((string) ($service['courier_code'] ?? 'INT')),
            'service_name' => Str::limit((string) ($service['service_name'] ?? ($locale === 'id' ? 'Standar' : 'Standard')), 24),
            'service_code' => ! empty($service['service_code']) ? strtoupper((string) $service['service_code']) : null,
            'issue_date' => ($shipment->issued_at ?? $shipment->created_at)?->format('Y-m-d') ?? now()->format('Y-m-d'),
            'weight_label' => number_format((float) $shipment->weight, 2).' kg',
            'package_type' => $this->formatPackageType((string) $shipment->package_type, $locale),
            'dimensions_label' => $dimensionsLabel,
            'sender' => [
                'name' => Str::limit((string) ($sender['name'] ?? ''), 48),
                'phone' => (string) ($sender['phone'] ?? ''),
                'address' => Str::limit((string) ($sender['address'] ?? ''), 95),
                'region_line' => Str::limit(implode(', ', array_filter([
                    $sender['district'] ?? null,
                    $sender['city'] ?? null,
                    $sender['province'] ?? null,
                ])), 75),
                'postal_code' => (string) ($sender['postal_code'] ?? ''),
            ],
            'recipient' => [
                'name' => Str::limit((string) ($recipient['name'] ?? ''), 56),
                'phone' => (string) ($recipient['phone'] ?? ''),
                'address' => Str::limit((string) ($recipient['address'] ?? ''), 135),
                'region_line' => Str::limit(implode(', ', array_filter([
                    $recipient['subdistrict'] ?? null,
                    $recipient['district'] ?? null,
                    $recipient['city'] ?? null,
                ])), 85),
                'province' => (string) ($recipient['province'] ?? ''),
                'postal_code' => (string) ($recipient['postal_code'] ?? ''),
            ],
            'items_summary' => array_map(static fn (string $line): string => Str::limit($line, 44), $visibleItems),
            'remaining_items_count' => $remainingCount,
            'notes' => $shipment->notes ? Str::limit(trim($shipment->notes), 72) : null,
        ];
    }

    private function formatPackageType(string $packageType, string $locale): string
    {
        if ($locale !== 'id') {
            return ucfirst($packageType);
        }

        return match (strtolower($packageType)) {
            'box' => 'Kotak',
            'pouch' => 'Kantong',
            'envelope' => 'Amplop',
            'tube' => 'Tabung',
            'cargo' => 'Kargo',
            'other' => 'Lainnya',
            default => ucfirst($packageType),
        };
    }
}
