<?php

namespace Tests\Feature\Api\V1;

use App\Models\Courier;
use App\Models\Sender;
use App\Models\Shipment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SenderApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_crud_senders_and_default_flag_is_exclusive(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $first = $this->postJson('/api/v1/senders', [
            'name' => 'Bandung Main Store',
            'phone' => '081234567890',
            'address' => 'Jl. Asia Afrika No. 10',
            'province' => 'Jawa Barat',
            'city' => 'Kota Bandung',
            'district' => 'Sumur Bandung',
            'subdistrict' => 'Braga',
            'postal_code' => '40111',
        ]);

        $first
            ->assertCreated()
            ->assertJsonPath('data.is_default', true);

        $firstId = $first->json('data.id');

        $second = $this->postJson('/api/v1/senders', [
            'name' => 'Jakarta Annex',
            'phone' => '081234567891',
            'address' => 'Jl. Sudirman No. 25',
            'province' => 'DKI Jakarta',
            'city' => 'Jakarta Selatan',
            'district' => 'Setiabudi',
            'postal_code' => '12920',
            'is_default' => true,
        ]);

        $second
            ->assertCreated()
            ->assertJsonPath('data.is_default', true);

        $secondId = $second->json('data.id');

        $this->assertDatabaseHas('senders', ['id' => $firstId, 'is_default' => false]);
        $this->assertDatabaseHas('senders', ['id' => $secondId, 'is_default' => true]);

        $this->putJson("/api/v1/senders/{$firstId}", [
            'name' => 'Bandung Main Store Updated',
            'phone' => '081234567890',
            'address' => 'Jl. Asia Afrika No. 12',
            'province' => 'Jawa Barat',
            'city' => 'Kota Bandung',
            'district' => 'Sumur Bandung',
            'postal_code' => '40111',
            'is_default' => true,
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Bandung Main Store Updated')
            ->assertJsonPath('data.is_default', true);

        $this->assertDatabaseHas('senders', ['id' => $secondId, 'is_default' => false]);

        $this->deleteJson("/api/v1/senders/{$secondId}")
            ->assertOk();

        $this->assertDatabaseMissing('senders', ['id' => $secondId]);
    }

    public function test_sender_linked_to_shipment_cannot_be_deleted_and_cross_user_access_is_forbidden(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $sender = Sender::query()->create([
            'user_id' => $owner->id,
            'name' => 'Protected Store',
            'phone' => '081200001111',
            'address' => 'Jl. Merdeka No. 1',
            'province' => 'Jawa Barat',
            'city' => 'Bandung',
            'district' => 'Sumur Bandung',
            'postal_code' => '40111',
            'is_default' => true,
        ]);

        $courier = Courier::query()->create([
            'user_id' => $owner->id,
            'name' => 'Internal Dispatch',
            'code' => 'INT',
            'is_active' => true,
        ]);

        Shipment::query()->create([
            'user_id' => $owner->id,
            'sender_id' => $sender->id,
            'courier_id' => $courier->id,
            'sender_snapshot' => $sender->toSnapshot(),
            'recipient_snapshot' => ['name' => 'Receiver', 'phone' => '081299998888'],
            'recipient_name' => 'Receiver',
            'recipient_phone' => '081299998888',
            'service_snapshot' => ['courier_name' => 'Internal Dispatch', 'courier_code' => 'INT'],
            'weight' => 1.5,
            'package_type' => 'box',
            'status' => 'draft',
        ]);

        Sanctum::actingAs($other);
        $this->getJson("/api/v1/senders/{$sender->id}")->assertForbidden();
        $this->deleteJson("/api/v1/senders/{$sender->id}")->assertForbidden();

        Sanctum::actingAs($owner);
        $this->deleteJson("/api/v1/senders/{$sender->id}")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Cannot delete a sender profile that is linked to existing shipments.');
    }
}
