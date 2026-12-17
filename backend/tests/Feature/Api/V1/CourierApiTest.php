<?php

namespace Tests\Feature\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourierApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_manage_couriers_and_services_with_unique_uppercase_codes(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $created = $this->postJson('/api/v1/couriers', [
            'name' => 'Internal Fleet',
            'code' => 'int-01',
            'is_active' => true,
            'services' => [
                ['name' => 'Standard', 'code' => 'std', 'is_active' => true],
            ],
        ]);

        $created
            ->assertCreated()
            ->assertJsonPath('data.code', 'INT-01')
            ->assertJsonPath('data.services.0.code', 'STD');

        $courierId = $created->json('data.id');

        $this->postJson('/api/v1/couriers', [
            'name' => 'Duplicate Code Courier',
            'code' => 'INT-01',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);

        $serviceCreated = $this->postJson("/api/v1/couriers/{$courierId}/services", [
            'name' => 'Same Day',
            'code' => 'smd',
            'is_active' => true,
        ]);

        $serviceCreated
            ->assertCreated()
            ->assertJsonPath('data.code', 'SMD');

        $serviceId = $serviceCreated->json('data.id');

        $this->putJson("/api/v1/couriers/{$courierId}/services/{$serviceId}", [
            'name' => 'Same Day Priority',
            'code' => 'SMD',
            'is_active' => false,
        ])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->getJson('/api/v1/couriers?active_only=1')
            ->assertOk()
            ->assertJsonCount(1, 'data.0.services');

        $this->deleteJson("/api/v1/couriers/{$courierId}/services/{$serviceId}")->assertOk();
        $this->deleteJson("/api/v1/couriers/{$courierId}")->assertOk();
    }

    public function test_courier_cross_user_access_is_forbidden(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        Sanctum::actingAs($owner);
        $courierId = $this->postJson('/api/v1/couriers', [
            'name' => 'Owner Courier',
            'code' => 'OWN',
        ])->assertCreated()->json('data.id');

        Sanctum::actingAs($other);
        $this->getJson("/api/v1/couriers/{$courierId}")->assertForbidden();
        $this->postJson("/api/v1/couriers/{$courierId}/services", [
            'name' => 'Injected',
            'code' => 'INJ',
        ])->assertForbidden();
    }
}
