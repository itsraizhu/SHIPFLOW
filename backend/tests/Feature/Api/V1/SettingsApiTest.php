<?php

namespace Tests\Feature\Api\V1;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SettingsApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_requests_to_settings_are_rejected(): void
    {
        $this->getJson('/api/v1/settings')->assertUnauthorized();
        $this->putJson('/api/v1/settings', ['default_paper_size' => 'A4'])->assertUnauthorized();
    }

    public function test_authenticated_user_can_read_and_update_preferences(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/settings')
            ->assertOk()
            ->assertJsonPath('data.settings.default_paper_size', '100x150mm')
            ->assertJsonPath('data.settings.theme', 'light')
            ->assertJsonPath('data.settings.locale', 'en');

        $this->putJson('/api/v1/settings', [
            'default_paper_size' => 'A4',
            'theme' => 'system',
            'locale' => 'id',
        ])
            ->assertOk()
            ->assertJsonPath('data.settings.default_paper_size', 'A4')
            ->assertJsonPath('data.settings.theme', 'system')
            ->assertJsonPath('data.settings.locale', 'id');

        $this->assertDatabaseHas('settings', [
            'user_id' => $user->id,
            'key' => 'default_paper_size',
            'value' => 'A4',
        ]);

        $this->assertDatabaseHas('settings', [
            'user_id' => $user->id,
            'key' => 'locale',
            'value' => 'id',
        ]);
    }

    public function test_settings_are_strictly_isolated_between_users_and_enforced_by_policy(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();

        $settingB = Setting::query()->create([
            'user_id' => $userB->id,
            'key' => 'default_paper_size',
            'value' => '100x150mm',
        ]);

        $this->assertFalse(Gate::forUser($userA)->allows('view', $settingB));
        $this->assertFalse(Gate::forUser($userA)->allows('update', $settingB));
        $this->assertTrue(Gate::forUser($userB)->allows('update', $settingB));

        Sanctum::actingAs($userA);
        $this->putJson('/api/v1/settings', [
            'default_paper_size' => 'A4',
        ])->assertOk();

        $this->assertDatabaseHas('settings', [
            'user_id' => $userB->id,
            'key' => 'default_paper_size',
            'value' => '100x150mm',
        ]);
    }
}
