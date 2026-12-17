<?php

namespace Tests\Feature\Api\V1;

use App\Models\Courier;
use App\Models\CourierService;
use App\Models\PrintLog;
use App\Models\Recipient;
use App\Models\Sender;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReportApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_reports_summary_shipments_and_exports_return_accurate_user_isolated_data(): void
    {
        $owner = User::factory()->create(['name' => 'Report Owner']);
        $other = User::factory()->create(['name' => 'Other User']);

        $sender = Sender::query()->create([
            'user_id' => $owner->id,
            'name' => 'Main Desk',
            'phone' => '081200001111',
            'address' => 'Jl. Braga No. 1',
            'province' => 'Jawa Barat',
            'city' => 'Bandung',
            'district' => 'Sumur Bandung',
            'postal_code' => '40111',
            'is_default' => true,
        ]);

        $recipient = Recipient::query()->create([
            'user_id' => $owner->id,
            'name' => '=CMD("evil") Buyer',
            'phone' => '081355551111',
            'address' => 'Jl. Thamrin No. 10',
            'province' => 'DKI Jakarta',
            'city' => 'Jakarta Pusat',
            'district' => 'Menteng',
            'postal_code' => '10310',
        ]);

        $courierA = Courier::query()->create([
            'user_id' => $owner->id,
            'name' => 'Internal Dispatch',
            'code' => 'INT',
            'is_active' => true,
        ]);
        $serviceA = CourierService::query()->create([
            'courier_id' => $courierA->id,
            'name' => 'Standard',
            'code' => 'STD',
            'is_active' => true,
        ]);

        $courierB = Courier::query()->create([
            'user_id' => $owner->id,
            'name' => 'Regional Express',
            'code' => 'REX',
            'is_active' => true,
        ]);

        // Seed another user's shipment to verify strict tenant isolation.
        $otherSender = Sender::query()->create([
            'user_id' => $other->id,
            'name' => 'Other Desk',
            'phone' => '081299998888',
            'address' => 'Jl. Other No. 9',
            'province' => 'Bali',
            'city' => 'Denpasar',
            'district' => 'Denpasar Selatan',
            'postal_code' => '80221',
            'is_default' => true,
        ]);
        $otherCourier = Courier::query()->create([
            'user_id' => $other->id,
            'name' => 'Other Courier',
            'code' => 'OTH',
            'is_active' => true,
        ]);

        Sanctum::actingAs($other);
        $this->postJson('/api/v1/shipments', [
            'sender_id' => $otherSender->id,
            'courier_id' => $otherCourier->id,
            'recipient' => [
                'name' => 'Other Tenant Customer',
                'phone' => '081233334444',
                'address' => 'Jl. Sunset Road No. 2',
                'province' => 'Bali',
                'city' => 'Badung',
                'district' => 'Kuta',
                'postal_code' => '80361',
            ],
            'weight' => 99.5,
            'package_type' => 'cargo',
            'shipping_cost' => 999000,
            'items' => [['item_name' => 'Other Secret Parcel', 'quantity' => 1]],
            'issue_now' => true,
        ])->assertCreated();

        // Create 2 active shipments + 1 cancelled shipment for owner.
        Sanctum::actingAs($owner);
        $s1 = $this->postJson('/api/v1/shipments', [
            'sender_id' => $sender->id,
            'recipient_id' => $recipient->id,
            'courier_id' => $courierA->id,
            'courier_service_id' => $serviceA->id,
            'weight' => 2.5,
            'package_type' => 'box',
            'shipping_cost' => 30000,
            'items' => [['item_name' => 'Glassware Set', 'quantity' => 2]],
            'issue_now' => true,
        ])->assertCreated()->json('data.id');

        $this->postJson('/api/v1/shipments', [
            'sender_id' => $sender->id,
            'recipient_id' => $recipient->id,
            'courier_id' => $courierB->id,
            'weight' => 1.5,
            'package_type' => 'pouch',
            'shipping_cost' => 15000,
            'items' => [['item_name' => 'Linen Shirt', 'quantity' => 1]],
            'issue_now' => true,
        ])->assertCreated();

        $sCancelled = $this->postJson('/api/v1/shipments', [
            'sender_id' => $sender->id,
            'recipient_id' => $recipient->id,
            'courier_id' => $courierA->id,
            'weight' => 5.0,
            'package_type' => 'box',
            'shipping_cost' => 50000,
            'items' => [['item_name' => 'Cancelled Item', 'quantity' => 1]],
            'issue_now' => true,
        ])->assertCreated()->json('data.id');

        $this->postJson("/api/v1/shipments/{$sCancelled}/cancel", ['reason' => 'Buyer cancelled'])->assertOk();

        PrintLog::query()->create([
            'shipment_id' => $s1,
            'user_id' => $owner->id,
            'copies' => 2,
            'paper_size' => '100x150mm',
            'print_method' => 'pdf_download',
            'result' => 'pdf_downloaded',
            'created_at' => now(),
        ]);

        // Verify summary aggregates exclude other tenant and exclude cancelled shipment from active weight/cost.
        $summary = $this->getJson('/api/v1/reports/summary')
            ->assertOk()
            ->assertJsonPath('data.totals.total', 3)
            ->assertJsonPath('data.totals.issued', 3)
            ->assertJsonPath('data.totals.ready_to_print', 2)
            ->assertJsonPath('data.totals.cancelled', 1)
            ->assertJsonPath('data.totals.active_weight_kg', 4)
            ->assertJsonPath('data.totals.recorded_shipping_cost', 45000)
            ->assertJsonPath('data.totals.print_requests_count', 1)
            ->assertJsonPath('data.totals.printed_copies_count', 2)
            ->json('data');

        $this->assertStringContainsString('User-entered', (string) $summary['totals']['cost_notice']);
        $this->assertCount(2, $summary['by_courier']);
        $this->assertCount(1, $summary['by_date']);

        // Filter by courierB only.
        $this->getJson("/api/v1/reports/shipments?courier_id={$courierB->id}")
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        // Verify CSV export headers, formula injection neutralization, and tenant isolation.
        $csvResponse = $this->get('/api/v1/reports/shipments/export/csv');
        $csvResponse->assertOk();
        $this->assertStringStartsWith('text/csv', (string) $csvResponse->headers->get('Content-Type'));
        $csvContent = $csvResponse->getContent();
        $this->assertStringContainsString('Recorded Shipping Cost (User-Entered)', $csvContent);
        $this->assertStringContainsString("'=CMD(", $csvContent);
        $this->assertStringNotContainsString('Other Tenant Customer', $csvContent);

        // Verify A4 Landscape PDF export dimensions (~297 x 210 mm).
        $pdfResponse = $this->get('/api/v1/reports/shipments/export/pdf');
        $pdfResponse->assertOk();
        $this->assertSame('application/pdf', $pdfResponse->headers->get('Content-Type'));
        $pdfBytes = $pdfResponse->getContent();
        $this->assertStringStartsWith('%PDF-', $pdfBytes);
        $this->assertStringContainsString('%%EOF', $pdfBytes);
        $matched = preg_match(
            '/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/',
            $pdfBytes,
            $matches,
        );
        $this->assertSame(1, $matched);
        $widthMm = ((float) $matches[3] - (float) $matches[1]) * 25.4 / 72.0;
        $heightMm = ((float) $matches[4] - (float) $matches[2]) * 25.4 / 72.0;
        $this->assertEqualsWithDelta(297.0, $widthMm, 0.5);
        $this->assertEqualsWithDelta(210.0, $heightMm, 0.5);

        // Verify filtered recent_activity excludes unmatched couriers (B9) and Indonesian CSV/PDF exports (F1).
        $filteredSummary = $this->getJson("/api/v1/reports/summary?courier_id={$courierB->id}&locale=id")
            ->assertOk()
            ->json('data');
        $this->assertStringContainsString('Catatan ongkos kirim', (string) $filteredSummary['totals']['cost_notice']);
        $this->assertCount(0, $filteredSummary['recent_activity']['print_logs']);

        $idCsv = $this->get('/api/v1/reports/shipments/export/csv?locale=id')
            ->assertOk()
            ->getContent();
        $this->assertStringContainsString('Ongkos Kirim Tercatat (Input Pengguna)', $idCsv);

        $idPdf = $this->get('/api/v1/reports/shipments/export/pdf?locale=id')
            ->assertOk()
            ->getContent();
        $this->assertStringStartsWith('%PDF-', $idPdf);
    }

    public function test_unauthenticated_report_requests_are_rejected(): void
    {
        $this->getJson('/api/v1/reports/summary')->assertUnauthorized();
        $this->getJson('/api/v1/reports/shipments')->assertUnauthorized();
        $this->getJson('/api/v1/reports/shipments/export/csv')->assertUnauthorized();
        $this->getJson('/api/v1/reports/shipments/export/pdf')->assertUnauthorized();
    }
}
