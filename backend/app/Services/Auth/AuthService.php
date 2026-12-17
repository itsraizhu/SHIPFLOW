<?php

namespace App\Services\Auth;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthService
{
    /**
     * @param  array{name: string, email: string, password: string, device_name?: string}  $validated
     * @return array{user: User, token: string}
     */
    public function register(array $validated): array
    {
        return DB::transaction(function () use ($validated): array {
            $user = User::query()->create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
            ]);

            Setting::query()->create([
                'user_id' => $user->id,
                'key' => 'default_paper_size',
                'value' => '100x150mm',
            ]);

            Setting::query()->create([
                'user_id' => $user->id,
                'key' => 'theme',
                'value' => 'light',
            ]);

            Setting::query()->create([
                'user_id' => $user->id,
                'key' => 'locale',
                'value' => $validated['locale'] ?? 'en',
            ]);

            $tokenName = $validated['device_name'] ?? 'shipflow-web';
            $token = $user->createToken($tokenName)->plainTextToken;

            return [
                'user' => $user,
                'token' => $token,
            ];
        });
    }

    /**
     * @param  array{email: string, password: string, device_name?: string}  $validated
     * @return array{user: User, token: string}
     *
     * @throws AuthenticationException
     */
    public function login(array $validated): array
    {
        $user = User::query()->where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw new AuthenticationException('Invalid email or password.');
        }

        $tokenName = $validated['device_name'] ?? 'shipflow-web';
        $token = $user->createToken($tokenName)->plainTextToken;

        return [
            'user' => $user,
            'token' => $token,
        ];
    }

    public function logout(User $user): void
    {
        $user->currentAccessToken()?->delete();
    }
}
