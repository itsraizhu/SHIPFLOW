<?php

namespace App\Services\Senders;

use App\Exceptions\DomainRuleException;
use App\Models\Sender;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class SenderService
{
    /**
     * @return Collection<int, Sender>
     */
    public function listForUser(User $user): Collection
    {
        return $user->senders()
            ->orderByDesc('is_default')
            ->orderBy('name')
            ->get();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(User $user, array $data): Sender
    {
        return DB::transaction(function () use ($user, $data): Sender {
            $hasExisting = $user->senders()->exists();
            $shouldBeDefault = (bool) ($data['is_default'] ?? false) || ! $hasExisting;

            if ($shouldBeDefault) {
                $user->senders()->where('is_default', true)->update(['is_default' => false]);
            }

            return $user->senders()->create([
                'name' => $data['name'],
                'phone' => $data['phone'],
                'address' => $data['address'],
                'province' => $data['province'],
                'city' => $data['city'],
                'district' => $data['district'],
                'subdistrict' => $data['subdistrict'] ?? null,
                'postal_code' => $data['postal_code'],
                'is_default' => $shouldBeDefault,
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(User $user, Sender $sender, array $data): Sender
    {
        return DB::transaction(function () use ($user, $sender, $data): Sender {
            $shouldBeDefault = array_key_exists('is_default', $data)
                ? (bool) $data['is_default']
                : $sender->is_default;

            if ($shouldBeDefault) {
                $user->senders()
                    ->where('id', '!=', $sender->id)
                    ->where('is_default', true)
                    ->update(['is_default' => false]);
            }

            $sender->update([
                'name' => $data['name'],
                'phone' => $data['phone'],
                'address' => $data['address'],
                'province' => $data['province'],
                'city' => $data['city'],
                'district' => $data['district'],
                'subdistrict' => $data['subdistrict'] ?? null,
                'postal_code' => $data['postal_code'],
                'is_default' => $shouldBeDefault,
            ]);

            return $sender->refresh();
        });
    }

    public function delete(User $user, Sender $sender): void
    {
        if ($sender->shipments()->exists()) {
            throw new DomainRuleException(
                'Cannot delete a sender profile that is linked to existing shipments.',
                422,
            );
        }

        DB::transaction(function () use ($user, $sender): void {
            $wasDefault = $sender->is_default;
            $sender->delete();

            if ($wasDefault) {
                $fallback = $user->senders()->orderByDesc('updated_at')->first();
                if ($fallback) {
                    $fallback->update(['is_default' => true]);
                }
            }
        });
    }
}
