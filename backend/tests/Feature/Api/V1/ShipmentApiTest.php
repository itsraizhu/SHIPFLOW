<?php

namespace Tests\Feature\Api\V1;

use App\Models\Courier;
use App\Models\CourierService;
use App\Models\Recipient;
use App\Models\Sender;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ShipmentApiTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array{sender: Sender, recipient: Recipient, courier: Courier, service: CourierService}
     */
    private function seedDirectoryFor(User $user): array
    {
        $sender = Sender::query()->create([
            'user_id' => $user->id,
            'name' => 'Bandung Store',
            'phone' => '081211112222',
            'address' => 'Jl. Braga No. 10',
            'province' => 'Jawa Barat',
            'city' => 'Kota Bandung',
            'district' => 'Sumur Bandung',
            'subdistrict' => 'Braga',
            'postal_code' => '40111',
            'is_default' => true,
        ]);

        $recipient = Recipient::query()->create([
            'user_id' => $user->id,
            'name' => 'Dian Pratama',
            'phone' => '081344445555',
            'address' => 'Jl. Kebon Sirih No. 21',
            'province' => 'DKI Jakarta',
            'city' => 'Jakarta Pusat',
            'district' => 'Menteng',
            'postal_code' => '10340',
        ]);

        $courier = Courier::query()->create([
            'user_id' => $user->id,
            'name' => 'Internal Dispatch',
            'code' => 'INT',
            'is_active' => true,
        ]);

        $service = CourierService::query()->create([
            'courier_id' => $courier->id,
            'name' => 'Standard Delivery',
            'code' => 'STD',
            'is_active' => true,
        ]);

        return compact('sender', 'recipient', 'courier', 'service');
    }

    public function test_draft_creation_editing_issuance_and_immutable_snapshots(): void
    {
        $user = User::factory()->create();
        $dir = $this->seedDirectoryFor($user);
        Sanctum::actingAs($user);

        $draftResponse = $this->postJson('/api/v1/shipments', [
            'sender_id' => $dir['sender']->id,
            'recipient_id' => $dir['recipient']->id,
            'courier_id' => $dir['courier']->id,
            'courier_service_id' => $dir['service']->id,
            'weight' => 1.25,
            'package_type' => 'box',
            'dimensions' => ['length_cm' => 20, 'width_cm' => 15, 'height_cm' => 10],
            'shipping_cost' => 25000,
            'notes' => 'Handle carefully',
            'items' => [
                ['item_name' => 'Ceramic Mug Set', 'quantity' => 2],
            ],
            'issue_now' => false,
        ]);

        $draftResponse
            ->assertCreated()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.tracking_number', null)
            ->assertJsonPath('data.sender_snapshot.name', 'Bandung Store')
            ->assertJsonPath('data.recipient_snapshot.name', 'Dian Pratama');

        $shipmentId = $draftResponse->json('data.id');

        $this->putJson("/api/v1/shipments/{$shipmentId}", [
            'sender_id' => $dir['sender']->id,
            'recipient_id' => $dir['recipient']->id,
            'courier_id' => $dir['courier']->id,
            'courier_service_id' => $dir['service']->id,
            'weight' => 1.75,
            'package_type' => 'box',
            'items' => [
                ['item_name' => 'Ceramic Mug Set', 'quantity' => 3],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.weight', 1.75)
            ->assertJsonPath('data.items.0.quantity', 3);

        $issuedResponse = $this->postJson("/api/v1/shipments/{$shipmentId}/issue");
        $issuedResponse
            ->assertOk()
            ->assertJsonPath('data.status', 'ready_to_print');

        $trackingNumber = $issuedResponse->json('data.tracking_number');
        $this->assertMatchesRegularExpression('/^SF-\d{8}-00001$/', (string) $trackingNumber);

        // Mutate saved sender, recipient, and courier records after issuance.
        $dir['sender']->update(['name' => 'Renamed Store', 'address' => 'New Sender Address']);
        $dir['recipient']->update(['name' => 'Renamed Recipient', 'address' => 'New Recipient Address']);
        $dir['courier']->update(['name' => 'Renamed Courier']);

        // Issued shipment snapshots must remain unchanged.
        $this->getJson("/api/v1/shipments/{$shipmentId}")
            ->assertOk()
            ->assertJsonPath('data.sender_snapshot.name', 'Bandung Store')
            ->assertJsonPath('data.sender_snapshot.address', 'Jl. Braga No. 10')
            ->assertJsonPath('data.recipient_snapshot.name', 'Dian Pratama')
            ->assertJsonPath('data.recipient_snapshot.address', 'Jl. Kebon Sirih No. 21')
            ->assertJsonPath('data.service_snapshot.courier_name', 'Internal Dispatch');

        // Issued shipment cannot be edited or deleted.
        $this->putJson("/api/v1/shipments/{$shipmentId}", [
            'sender_id' => $dir['sender']->id,
            'recipient_id' => $dir['recipient']->id,
            'courier_id' => $dir['courier']->id,
            'weight' => 2.0,
            'package_type' => 'box',
            'items' => [['item_name' => 'Attempted Change', 'quantity' => 1]],
        ])->assertUnprocessable();

        $this->deleteJson("/api/v1/shipments/{$shipmentId}")->assertUnprocessable();
    }

    public function test_status_transitions_cancellation_and_never_reusing_tracking_numbers(): void
    {
        $user = User::factory()->create();
        $dir = $this->seedDirectoryFor($user);
        Sanctum::actingAs($user);

        $first = $this->postJson('/api/v1/shipments', [
            'sender_id' => $dir['sender']->id,
            'recipient_id' => $dir['recipient']->id,
            'courier_id' => $dir['courier']->id,
            'courier_service_id' => $dir['service']->id,
            'weight' => 0.8,
            'package_type' => 'pouch',
            'items' => [['item_name' => 'Cotton T-Shirt', 'quantity' => 1]],
            'issue_now' => true,
        ])->assertCreated();

        $firstId = $first->json('data.id');
        $firstTracking = $first->json('data.tracking_number');
        $this->assertMatchesRegularExpression('/^SF-\d{8}-00001$/', (string) $firstTracking);

        // Disallowed jump: ready_to_print -> shipped.
        $this->postJson("/api/v1/shipments/{$firstId}/status", ['status' => 'shipped'])
            ->assertUnprocessable();

        // Allowed operational progression: ready_to_print -> printed -> packed -> shipped.
        $this->postJson("/api/v1/shipments/{$firstId}/status", ['status' => 'printed'])
            ->assertOk()
            ->assertJsonPath('data.status', 'printed');

        $this->postJson("/api/v1/shipments/{$firstId}/status", ['status' => 'packed'])
            ->assertOk()
            ->assertJsonPath('data.status', 'packed');

        $this->postJson("/api/v1/shipments/{$firstId}/status", ['status' => 'shipped'])
            ->assertOk()
            ->assertJsonPath('data.status', 'shipped');

        // Terminal shipped state cannot be cancelled.
        $this->postJson("/api/v1/shipments/{$firstId}/cancel", ['reason' => 'Too late'])
            ->assertUnprocessable();

        // Issue a second shipment, cancel it, and verify tracking number is never reused.
        $second = $this->postJson('/api/v1/shipments', [
            'sender_id' => $dir['sender']->id,
            'recipient_id' => $dir['recipient']->id,
            'courier_id' => $dir['courier']->id,
            'weight' => 1.0,
            'package_type' => 'box',
            'items' => [['item_name' => 'Notebook Bundle', 'quantity' => 2]],
            'issue_now' => true,
        ])->assertCreated();

        $secondId = $second->json('data.id');
        $secondTracking = $second->json('data.tracking_number');
        $this->assertMatchesRegularExpression('/^SF-\d{8}-00002$/', (string) $secondTracking);

        $this->postJson("/api/v1/shipments/{$secondId}/cancel", ['reason' => 'Buyer changed address'])
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled')
            ->assertJsonPath('data.tracking_number', $secondTracking)
            ->assertJsonPath('data.cancellation_reason', 'Buyer changed address');

        $third = $this->postJson('/api/v1/shipments', [
            'sender_id' => $dir['sender']->id,
            'recipient_id' => $dir['recipient']->id,
            'courier_id' => $dir['courier']->id,
            'weight' => 1.0,
            'package_type' => 'box',
            'items' => [['item_name' => 'Notebook Bundle Reissue', 'quantity' => 2]],
            'issue_now' => true,
        ])->assertCreated();

        $this->assertMatchesRegularExpression('/^SF-\d{8}-00003$/', (string) $third->json('data.tracking_number'));

        // Verify search by item description & status filter & summary counts.
        $this->getJson('/api/v1/shipments?search=Reissue&status=ready_to_print')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $this->getJson('/api/v1/shipments/summary')
            ->assertOk()
            ->assertJsonPath('data.counts.total', 3)
            ->assertJsonPath('data.counts.shipped', 1)
            ->assertJsonPath('data.counts.cancelled', 1)
            ->assertJsonPath('data.counts.ready_to_print', 1);
    }

    public function test_cross_user_shipment_and_foreign_key_injection_are_blocked(): void
    {
        $owner = User::factory()->create();
        $attacker = User::factory()->create();
        $ownerDir = $this->seedDirectoryFor($owner);
        $attackerDir = $this->seedDirectoryFor($attacker);

        Sanctum::actingAs($owner);
        $shipmentId = $this->postJson('/api/v1/shipments', [
            'sender_id' => $ownerDir['sender']->id,
            'recipient_id' => $ownerDir['recipient']->id,
            'courier_id' => $ownerDir['courier']->id,
            'weight' => 1.0,
            'package_type' => 'box',
            'items' => [['item_name' => 'Private Parcel', 'quantity' => 1]],
        ])->assertCreated()->json('data.id');

        Sanctum::actingAs($attacker);

        // Attacker cannot view, issue, or cancel owner's shipment.
        $this->getJson("/api/v1/shipments/{$shipmentId}")->assertForbidden();
        $this->postJson("/api/v1/shipments/{$shipmentId}/issue")->assertForbidden();
        $this->postJson("/api/v1/shipments/{$shipmentId}/cancel", ['reason' => 'Unauthorized'])->assertForbidden();

        // Attacker cannot reference owner's sender_id or courier_id in a new shipment.
        $this->postJson('/api/v1/shipments', [
            'sender_id' => $ownerDir['sender']->id,
            'recipient_id' => $attackerDir['recipient']->id,
            'courier_id' => $ownerDir['courier']->id,
            'weight' => 1.0,
            'package_type' => 'box',
            'items' => [['item_name' => 'Cross Tenant Attempt', 'quantity' => 1]],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['sender_id', 'courier_id']);
    }

    public function test_non_numeric_courier_id_returns_422_and_inactive_courier_cannot_be_issued_and_search_escapes_wildcards(): void
    {
        $user = User::factory()->create();
        $dir = $this->seedDirectoryFor($user);
        Sanctum::actingAs($user);

        // Non-numeric courier_id with courier_service_id must return 422, never PostgreSQL 500 (B3).
        $this->postJson('/api/v1/shipments', [
            'sender_id' => $dir['sender']->id,
            'recipient_id' => $dir['recipient']->id,
            'courier_id' => 'not-an-int',
            'courier_service_id' => $dir['service']->id,
            'weight' => 1.0,
            'package_type' => 'box',
            'items' => [['item_name' => 'Test Item', 'quantity' => 1]],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['courier_id']);

        // Create a draft, deactivate its courier, and verify issuance is rejected (B5).
        $draftId = $this->postJson('/api/v1/shipments', [
            'sender_id' => $dir['sender']->id,
            'recipient_id' => $dir['recipient']->id,
            'courier_id' => $dir['courier']->id,
            'courier_service_id' => $dir['service']->id,
            'weight' => 1.0,
            'package_type' => 'box',
            'items' => [['item_name' => '100% Cotton Box', 'quantity' => 1]],
            'issue_now' => false,
        ])->assertCreated()->json('data.id');

        $dir['courier']->update(['is_active' => false]);
        $this->postJson("/api/v1/shipments/{$draftId}/issue")->assertUnprocessable();

        // Escaped wildcard search: '_' must not match arbitrary single characters (B9).
        $this->getJson('/api/v1/shipments?search=100%')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $this->getJson('/api/v1/shipments?search=100_')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);
    }
}
