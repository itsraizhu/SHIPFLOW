<?php

namespace App\Services\Settings;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class UserSettingsService
{
    /**
     * @var array<string, string>
     */
    private const DEFAULTS = [
        'default_paper_size' => '100x150mm',
        'theme' => 'light',
        'locale' => 'en',
    ];

    /**
     * @return array<string, string>
     */
    public function getForUser(User $user): array
    {
        $stored = $user->settings()
            ->whereIn('key', array_keys(self::DEFAULTS))
            ->pluck('value', 'key')
            ->all();

        return array_merge(self::DEFAULTS, array_filter($stored, fn ($value): bool => is_string($value)));
    }

    /**
     * @param  array<string, string>  $values
     * @return array<string, string>
     */
    public function updateForUser(User $user, array $values): array
    {
        $allowed = array_intersect_key($values, self::DEFAULTS);

        DB::transaction(function () use ($user, $allowed): void {
            foreach ($allowed as $key => $value) {
                $existing = Setting::query()
                    ->where('user_id', $user->id)
                    ->where('key', $key)
                    ->first();

                if ($existing) {
                    Gate::forUser($user)->authorize('update', $existing);
                    $existing->update(['value' => $value]);
                } else {
                    Setting::query()->create([
                        'user_id' => $user->id,
                        'key' => $key,
                        'value' => $value,
                    ]);
                }
            }
        });

        return $this->getForUser($user);
    }
}
