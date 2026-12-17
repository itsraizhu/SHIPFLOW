<?php

namespace Tests\Feature\Api\V1;

use App\Models\Courier;
use App\Models\CourierService;
use App\Models\Recipient;
use App\Models\Sender;
use App\Models\Shipment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class LabelAndPrintApiTest extends TestCase
{
    use RefreshDatabase;

    private function createIssuedShipment(User $user, bool $withLongAddress = false): Shipment
    {
        $sender = Sender::query()->firstOrCreate(
            ['user_id' => $user->id, 'name' => 'Bandung Parcel Desk'],
            [
                'phone' => '081211112222',
                'address' => 'Jl. Braga No. 42, Gudang B, Lantai 2',
                'province' => 'Jawa Barat',
                'city' => 'Kota Bandung',
                'district' => 'Sumur Bandung',
                'subdistrict' => 'Braga',
                'postal_code' => '40111',
                'is_default' => true,
            ],
        );

        $recipient = Recipient::query()->create([
            'user_id' => $user->id,
            'name' => 'Rina Kartika',
            'phone' => '081355500201',
            'address' => $withLongAddress
                ? str_repeat('Jl. Diponegoro Komplek Perumahan Indah Blok C No. 18 ', 4)
                : 'Jl. Diponegoro No. 18',
            'province' => 'DKI Jakarta',
            'city' => 'Jakarta Pusat',
            'district' => 'Menteng',
            'subdistrict' => 'Menteng',
            'postal_code' => '10310',
        ]);

        $courier = Courier::query()->firstOrCreate(
            ['user_id' => $user->id, 'code' => 'INT'],
            ['name' => 'Internal Dispatch', 'is_active' => true],
        );

        $service = CourierService::query()->firstOrCreate(
            ['courier_id' => $courier->id, 'code' => 'STD'],
            ['name' => 'Standard Delivery', 'is_active' => true],
        );

        Sanctum::actingAs($user);

        $items = $withLongAddress
            ? [
                ['item_name' => 'Ceramic Mug Set', 'quantity' => 2],
                ['item_name' => 'Glass Pitcher', 'quantity' => 1],
                ['item_name' => 'Linen Napkin Pack', 'quantity' => 4],
                ['item_name' => 'Serving Tray', 'quantity' => 1],
                ['item_name' => 'Bamboo Coasters', 'quantity' => 6],
            ]
            : [['item_name' => 'Ceramic Mug Set', 'quantity' => 2]];

        $response = $this->postJson('/api/v1/shipments', [
            'sender_id' => $sender->id,
            'recipient_id' => $recipient->id,
            'courier_id' => $courier->id,
            'courier_service_id' => $service->id,
            'weight' => 1.75,
            'package_type' => 'box',
            'dimensions' => ['length_cm' => 25, 'width_cm' => 18, 'height_cm' => 12],
            'notes' => $withLongAddress ? str_repeat('Fragile glass items handle carefully. ', 3) : 'Fragile',
            'items' => $items,
            'issue_now' => true,
        ])->assertCreated();

        return Shipment::query()->findOrFail($response->json('data.id'));
    }

    /**
     * @return array{width_mm: float, height_mm: float, page_count: int}
     */
    private function inspectPdfMetrics(string $pdfBytes): array
    {
        $this->assertStringStartsWith('%PDF-', $pdfBytes);
        $this->assertStringContainsString('%%EOF', $pdfBytes);

        $matched = preg_match(
            '/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/',
            $pdfBytes,
            $matches,
        );
        $this->assertSame(1, $matched, 'PDF /MediaBox not found in generated PDF.');

        $widthPt = (float) $matches[3] - (float) $matches[1];
        $heightPt = (float) $matches[4] - (float) $matches[2];
        $pageCount = preg_match_all('/\/Type\s*\/Page\b/', $pdfBytes);

        return [
            'width_mm' => $widthPt * 25.4 / 72.0,
            'height_mm' => $heightPt * 25.4 / 72.0,
            'page_count' => $pageCount,
        ];
    }

    public function test_label_preview_generates_optically_decodable_code128_barcode_and_safe_qr_code(): void
    {
        $user = User::factory()->create();
        $shipment = $this->createIssuedShipment($user);

        Sanctum::actingAs($user);
        $response = $this->getJson("/api/v1/shipments/{$shipment->id}/label?paper_size=100x150mm")
            ->assertOk()
            ->assertJsonPath('data.tracking_number', $shipment->tracking_number)
            ->assertJsonPath('data.paper_size', '100x150mm');

        $data = $response->json('data');
        $this->assertStringContainsString('INTERNAL SHIPFLOW LABEL', (string) $data['notice']);
        $this->assertStringContainsString('INTERNAL SHIPFLOW LABEL', (string) $data['html_preview']);
        $this->assertStringStartsWith('data:image/png;base64,', (string) $data['barcode_png_data_uri']);
        $this->assertStringStartsWith('data:image/png;base64,', (string) $data['qr_png_data_uri']);

        // Ensure QR payload carries only the safe internal shipment URL and zero recipient PII.
        $this->assertStringContainsString((string) $shipment->tracking_number, (string) $data['qr_payload']);
        $this->assertStringNotContainsString('081355500201', (string) $data['qr_payload']);
        $this->assertStringNotContainsString('Diponegoro', (string) $data['qr_payload']);

        // Optically decode both PNGs using ZXing via Node helper script.
        $decoderScript = realpath(base_path('../frontend/scripts/decode-barcode-qr.mjs'));
        $this->assertNotFalse($decoderScript, 'ZXing decoder helper script not found.');

        $process = new Process(['node', $decoderScript]);
        $process->setInput(json_encode([
            'barcodeDataUri' => $data['barcode_png_data_uri'],
            'qrDataUri' => $data['qr_png_data_uri'],
        ], JSON_THROW_ON_ERROR));
        $process->mustRun();

        $decoded = json_decode($process->getOutput(), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame('CODE_128', $decoded['barcode']['format']);
        $this->assertSame($shipment->tracking_number, $decoded['barcode']['text']);
        $this->assertSame('QR_CODE', $decoded['qr']['format']);
        $this->assertSame($data['qr_payload'], $decoded['qr']['text']);
    }

    public function test_pdf_dimensions_are_exact_100x150mm_and_a4_with_zero_overflow_pages(): void
    {
        $user = User::factory()->create();
        $shipmentLong = $this->createIssuedShipment($user, withLongAddress: true);
        $shipmentTwo = $this->createIssuedShipment($user);
        $shipmentThree = $this->createIssuedShipment($user);

        Sanctum::actingAs($user);

        // Single 100 x 150 mm PDF (even with long address and 5 items must fit on exactly 1 page).
        $thermalResponse = $this->get("/api/v1/shipments/{$shipmentLong->id}/label/pdf?paper_size=100x150mm&copies=1");
        $thermalResponse->assertOk();
        $this->assertSame('application/pdf', $thermalResponse->headers->get('Content-Type'));
        $thermalMetrics = $this->inspectPdfMetrics($thermalResponse->getContent());
        $this->assertEqualsWithDelta(100.0, $thermalMetrics['width_mm'], 0.2);
        $this->assertEqualsWithDelta(150.0, $thermalMetrics['height_mm'], 0.2);
        $this->assertSame(1, $thermalMetrics['page_count']);

        // Single A4 PDF (210 x 297 mm, 1 page).
        $a4Response = $this->get("/api/v1/shipments/{$shipmentLong->id}/label/pdf?paper_size=A4&copies=1");
        $a4Response->assertOk();
        $a4Metrics = $this->inspectPdfMetrics($a4Response->getContent());
        $this->assertEqualsWithDelta(210.0, $a4Metrics['width_mm'], 0.2);
        $this->assertEqualsWithDelta(297.0, $a4Metrics['height_mm'], 0.2);
        $this->assertSame(1, $a4Metrics['page_count']);

        // Bulk 3 shipments on 100x150mm -> 3 pages + 3 print logs recorded.
        $bulkThermal = $this->postJson('/api/v1/shipments/bulk-label', [
            'shipment_ids' => [$shipmentLong->id, $shipmentTwo->id, $shipmentThree->id],
            'paper_size' => '100x150mm',
            'copies' => 1,
            'log_action' => 'bulk_pdf_download',
        ]);
        $bulkThermal->assertOk();
        $bulkThermalMetrics = $this->inspectPdfMetrics($bulkThermal->getContent());
        $this->assertEqualsWithDelta(100.0, $bulkThermalMetrics['width_mm'], 0.2);
        $this->assertEqualsWithDelta(150.0, $bulkThermalMetrics['height_mm'], 0.2);
        $this->assertSame(3, $bulkThermalMetrics['page_count']);

        // Bulk 3 shipments on A4 (2-up per sheet) -> 2 pages.
        $bulkA4 = $this->postJson('/api/v1/shipments/bulk-label', [
            'shipment_ids' => [$shipmentLong->id, $shipmentTwo->id, $shipmentThree->id],
            'paper_size' => 'A4',
            'copies' => 1,
            'log_action' => 'none',
        ]);
        $bulkA4->assertOk();
        $bulkA4Metrics = $this->inspectPdfMetrics($bulkA4->getContent());
        $this->assertEqualsWithDelta(210.0, $bulkA4Metrics['width_mm'], 0.2);
        $this->assertEqualsWithDelta(297.0, $bulkA4Metrics['height_mm'], 0.2);
        $this->assertSame(2, $bulkA4Metrics['page_count']);
    }

    public function test_draft_cancelled_and_cross_user_labels_are_rejected_and_print_logs_are_isolated(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $issued = $this->createIssuedShipment($owner);

        // Create unissued draft for owner.
        Sanctum::actingAs($owner);
        $draftId = $this->postJson('/api/v1/shipments', [
            'sender_id' => $issued->sender_id,
            'recipient_id' => $issued->recipient_id,
            'courier_id' => $issued->courier_id,
            'courier_service_id' => $issued->courier_service_id,
            'weight' => 1.0,
            'package_type' => 'box',
            'items' => [['item_name' => 'Draft Item', 'quantity' => 1]],
            'issue_now' => false,
        ])->assertCreated()->json('data.id');

        $this->getJson("/api/v1/shipments/{$draftId}/label")->assertUnprocessable();
        $this->getJson("/api/v1/shipments/{$draftId}/label/pdf")->assertUnprocessable();

        // Record browser print dialog request: must NOT silently mark shipment as printed.
        $this->postJson('/api/v1/print-logs', [
            'shipment_id' => $issued->id,
            'copies' => 2,
            'paper_size' => '100x150mm',
            'print_method' => 'browser_print_dialog',
            'result' => 'print_dialog_requested',
        ])
            ->assertCreated()
            ->assertJsonPath('data.copies', 2)
            ->assertJsonPath('data.result', 'print_dialog_requested');

        $this->assertSame('ready_to_print', $issued->fresh()->status->value);

        $this->getJson("/api/v1/print-logs?shipment_id={$issued->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        // Cross-user access is forbidden and print logs are isolated.
        Sanctum::actingAs($other);
        $this->getJson("/api/v1/shipments/{$issued->id}/label")->assertForbidden();
        $this->getJson("/api/v1/shipments/{$issued->id}/label/pdf")->assertForbidden();
        $this->postJson('/api/v1/shipments/bulk-label', [
            'shipment_ids' => [$issued->id],
            'paper_size' => '100x150mm',
        ])->assertForbidden();
        $this->getJson('/api/v1/print-logs')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        // Cancel issued shipment and verify printing and print logging are both blocked (B5).
        Sanctum::actingAs($owner);
        $this->postJson("/api/v1/shipments/{$issued->id}/cancel", ['reason' => 'Order cancelled'])->assertOk();
        $this->getJson("/api/v1/shipments/{$issued->id}/label")->assertUnprocessable();
        $this->postJson('/api/v1/print-logs', [
            'shipment_id' => $issued->id,
            'copies' => 1,
            'paper_size' => '100x150mm',
            'print_method' => 'pdf_download',
            'result' => 'pdf_downloaded',
        ])->assertUnprocessable();
    }

    public function test_indonesian_label_preview_copies_and_logged_pdf_preserve_exact_dimensions(): void
    {
        $user = User::factory()->create();
        $shipment = $this->createIssuedShipment($user, withLongAddress: true);

        Sanctum::actingAs($user);

        // Preview with copies=3 and locale=id renders 3 Indonesian thermal labels.
        $previewResponse = $this->getJson("/api/v1/shipments/{$shipment->id}/label?paper_size=100x150mm&copies=3&locale=id")
            ->assertOk()
            ->assertJsonPath('data.copies', 3)
            ->assertJsonPath('data.locale', 'id');

        $html = (string) $previewResponse->json('data.html_preview');
        $this->assertStringContainsString('LABEL INTERNAL SHIPFLOW', $html);
        $this->assertStringContainsString('Penerima / Tujuan', $html);
        $this->assertSame(3, substr_count($html, 'class="label-frame"'));

        // Indonesian 100x150mm PDF with log_action=pdf_download fits on 1 page and records print log.
        $pdfResponse = $this->get("/api/v1/shipments/{$shipment->id}/label/pdf?paper_size=100x150mm&copies=1&locale=id&log_action=pdf_download");
        $pdfResponse->assertOk();
        $metrics = $this->inspectPdfMetrics($pdfResponse->getContent());
        $this->assertEqualsWithDelta(100.0, $metrics['width_mm'], 0.2);
        $this->assertEqualsWithDelta(150.0, $metrics['height_mm'], 0.2);
        $this->assertSame(1, $metrics['page_count']);

        $this->getJson("/api/v1/print-logs?shipment_id={$shipment->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
    }
}
