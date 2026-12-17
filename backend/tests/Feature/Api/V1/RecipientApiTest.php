<?php

namespace Tests\Feature\Api\V1;

use App\Models\Courier;
use App\Models\Recipient;
use App\Models\Sender;
use App\Models\Shipment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RecipientApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_crud_and_search_recipients(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $created = $this->postJson('/api/v1/recipients', [
            'name' => 'Siti Rahmawati',
            'phone' => '081377770001',
            'address' => 'Jl. Malioboro No. 50',
            'province' => 'DI Yogyakarta',
            'city' => 'Kota Yogyakarta',
            'district' => 'Danurejan',
            'subdistrict' => 'Suryatmajan',
            'postal_code' => '55213',
        ])->assertCreated();

        $recipientId = $created->json('data.id');

        $this->postJson('/api/v1/recipients', [
            'name' => 'Andi Wijaya',
            'phone' => '081377770002',
            'address' => 'Jl. Diponegoro No. 20',
            'province' => 'Jawa Tengah',
            'city' => 'Kota Semarang',
            'district' => 'Semarang Tengah',
            'postal_code' => '50132',
        ])->assertCreated();

        $this->getJson('/api/v1/recipients?search=malioboro')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.name', 'Siti Rahmawati');

        $this->putJson("/api/v1/recipients/{$recipientId}", [
            'name' => 'Siti Rahmawati Updated',
            'phone' => '081377770001',
            'address' => 'Jl. Malioboro No. 52',
            'province' => 'DI Yogyakarta',
            'city' => 'Kota Yogyakarta',
            'district' => 'Danurejan',
            'postal_code' => '55213',
        ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Siti Rahmawati Updated');

        $this->deleteJson("/api/v1/recipients/{$recipientId}")->assertOk();
        $this->assertDatabaseMissing('recipients', ['id' => $recipientId]);
    }

    public function test_recipient_with_shipment_history_cannot_be_deleted_and_cross_user_access_is_denied(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $sender = Sender::query()->create([
            'user_id' => $owner->id,
            'name' => 'Main Sender',
            'phone' => '081200001112',
            'address' => 'Jl. Braga No. 1',
            'province' => 'Jawa Barat',
            'city' => 'Bandung',
            'district' => 'Sumur Bandung',
            'postal_code' => '40111',
            'is_default' => true,
        ]);

        $recipient = Recipient::query()->create([
            'user_id' => $owner->id,
            'name' => 'Protected Recipient',
            'phone' => '081399990001',
            'address' => 'Jl. Thamrin No. 5',
            'province' => 'DKI Jakarta',
            'city' => 'Jakarta Pusat',
            'district' => 'Menteng',
            'postal_code' => '10310',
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
            'recipient_id' => $recipient->id,
            'courier_id' => $courier->id,
            'sender_snapshot' => $sender->toSnapshot(),
            'recipient_snapshot' => $recipient->toSnapshot(),
            'recipient_name' => $recipient->name,
            'recipient_phone' => $recipient->phone,
            'service_snapshot' => ['courier_name' => 'Internal Dispatch', 'courier_code' => 'INT'],
            'weight' => 2.0,
            'package_type' => 'box',
            'status' => 'draft',
        ]);

        Sanctum::actingAs($other);
        $this->getJson("/api/v1/recipients/{$recipient->id}")->assertForbidden();

        Sanctum::actingAs($owner);
        $this->deleteJson("/api/v1/recipients/{$recipient->id}")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Cannot delete a recipient record that is referenced by shipment history.');
    }
}
