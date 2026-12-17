<?php

namespace App\Services\Recipients;

use App\Exceptions\DomainRuleException;
use App\Models\Recipient;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class RecipientService
{
    public function paginateForUser(User $user, ?string $search = null, int $perPage = 15): LengthAwarePaginator
    {
        $perPage = max(1, min($perPage, 100));
        $query = $user->recipients()->orderBy('name')->orderByDesc('id');

        if ($search !== null && trim($search) !== '') {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], trim($search));
            $term = '%'.$escaped.'%';
            $query->where(function ($builder) use ($term): void {
                $builder
                    ->where('name', 'ilike', $term)
                    ->orWhere('phone', 'ilike', $term)
                    ->orWhere('address', 'ilike', $term)
                    ->orWhere('city', 'ilike', $term)
                    ->orWhere('postal_code', 'ilike', $term);
            });
        }

        return $query->paginate($perPage);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(User $user, array $data): Recipient
    {
        return $user->recipients()->create([
            'name' => $data['name'],
            'phone' => $data['phone'],
            'address' => $data['address'],
            'province' => $data['province'],
            'city' => $data['city'],
            'district' => $data['district'],
            'subdistrict' => $data['subdistrict'] ?? null,
            'postal_code' => $data['postal_code'],
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Recipient $recipient, array $data): Recipient
    {
        $recipient->update([
            'name' => $data['name'],
            'phone' => $data['phone'],
            'address' => $data['address'],
            'province' => $data['province'],
            'city' => $data['city'],
            'district' => $data['district'],
            'subdistrict' => $data['subdistrict'] ?? null,
            'postal_code' => $data['postal_code'],
        ]);

        return $recipient->refresh();
    }

    public function delete(Recipient $recipient): void
    {
        if ($recipient->shipments()->exists()) {
            throw new DomainRuleException(
                'Cannot delete a recipient record that is referenced by shipment history.',
                422,
            );
        }

        $recipient->delete();
    }
}
