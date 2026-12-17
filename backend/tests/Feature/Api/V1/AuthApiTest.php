<?php

namespace Tests\Feature\Api\V1;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_ok(): void
    {
        $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertExactJson([
                'status' => 'ok',
                'service' => 'shipflow-api',
                'version' => 'v1',
            ]);
    }

    public function test_user_can_register_and_receives_sanctum_token_and_default_settings(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Bandung Parcel Desk',
            'email' => 'Desk@Example.com',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('message', 'Account created.')
            ->assertJsonPath('data.user.name', 'Bandung Parcel Desk')
            ->assertJsonPath('data.user.email', 'desk@example.com')
            ->assertJsonStructure([
                'message',
                'data' => [
                    'user' => ['id', 'name', 'email', 'created_at', 'updated_at'],
                    'token',
                ],
            ]);

        $user = User::query()->where('email', 'desk@example.com')->firstOrFail();
        $this->assertTrue(Hash::check('StrongPass123!', $user->password));
        $this->assertDatabaseHas('settings', [
            'user_id' => $user->id,
            'key' => 'default_paper_size',
            'value' => '100x150mm',
        ]);
    }

    public function test_registration_rejects_duplicate_email_case_insensitively_and_short_password(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $this->postJson('/api/v1/auth/register', [
            'name' => 'Duplicate User',
            'email' => 'TAKEN@example.com',
            'password' => 'short',
            'password_confirmation' => 'mismatch',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_user_can_login_access_profile_and_logout_revokes_token(): void
    {
        User::factory()->create([
            'name' => 'Store Admin',
            'email' => 'admin@example.com',
            'password' => 'SecretPass123!',
        ]);

        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'email' => 'ADMIN@example.com',
            'password' => 'SecretPass123!',
            'device_name' => 'phpunit',
        ]);

        $loginResponse
            ->assertOk()
            ->assertJsonPath('data.user.email', 'admin@example.com');

        $token = $loginResponse->json('data.token');
        $this->assertIsString($token);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.email', 'admin@example.com');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('message', 'Signed out.');

        // Clear cached guard state so Sanctum re-validates the revoked token against PostgreSQL.
        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();
    }

    public function test_login_rejects_invalid_credentials_and_enforces_rate_limit(): void
    {
        User::factory()->create([
            'email' => 'ratelimit@example.com',
            'password' => 'ValidPass123!',
        ]);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'ratelimit@example.com',
                'password' => 'WrongPassword!',
            ])->assertUnauthorized();
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => 'ratelimit@example.com',
            'password' => 'WrongPassword!',
        ])->assertTooManyRequests();
    }

    public function test_protected_auth_endpoints_reject_unauthenticated_requests(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->postJson('/api/v1/auth/logout')->assertUnauthorized();
    }
}
