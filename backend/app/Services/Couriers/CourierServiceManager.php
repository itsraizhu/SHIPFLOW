<?php

namespace App\Services\Couriers;

use App\Exceptions\DomainRuleException;
use App\Models\Courier;
use App\Models\CourierService;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class CourierServiceManager
{
    /**
     * @return Collection<int, Courier>
     */
    public function listForUser(User $user, bool $activeOnly = false): Collection
    {
        $query = $user->couriers()->orderBy('name');

        if ($activeOnly) {
            $query->where('is_active', true)
                ->with(['services' => fn ($q) => $q->where('is_active', true)->orderBy('name')]);
        } else {
            $query->with('services');
        }

        return $query->get();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createCourier(User $user, array $data): Courier
    {
        return DB::transaction(function () use ($user, $data): Courier {
            $courier = $user->couriers()->create([
                'name' => $data['name'],
                'code' => $data['code'],
                'is_active' => (bool) ($data['is_active'] ?? true),
            ]);

            if (! empty($data['services']) && is_array($data['services'])) {
                foreach ($data['services'] as $serviceData) {
                    $courier->services()->create([
                        'name' => $serviceData['name'],
                        'code' => $serviceData['code'],
                        'is_active' => (bool) ($serviceData['is_active'] ?? true),
                    ]);
                }
            }

            return $courier->load('services');
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateCourier(Courier $courier, array $data): Courier
    {
        $courier->update([
            'name' => $data['name'],
            'code' => $data['code'],
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $courier->is_active,
        ]);

        return $courier->refresh()->load('services');
    }

    public function deleteCourier(Courier $courier): void
    {
        if ($courier->shipments()->exists()) {
            throw new DomainRuleException(
                'Cannot delete a courier that is referenced by existing shipments. Mark it inactive instead.',
                422,
            );
        }

        $courier->delete();
    }

    /**
     * @return Collection<int, CourierService>
     */
    public function listServices(Courier $courier): Collection
    {
        return $courier->services()->get();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createService(Courier $courier, array $data): CourierService
    {
        return $courier->services()->create([
            'name' => $data['name'],
            'code' => $data['code'],
            'is_active' => (bool) ($data['is_active'] ?? true),
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateService(Courier $courier, CourierService $service, array $data): CourierService
    {
        if ($service->courier_id !== $courier->id) {
            throw new DomainRuleException('The selected service does not belong to this courier.', 404);
        }

        $service->update([
            'name' => $data['name'],
            'code' => $data['code'],
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $service->is_active,
        ]);

        return $service->refresh();
    }

    public function deleteService(Courier $courier, CourierService $service): void
    {
        if ($service->courier_id !== $courier->id) {
            throw new DomainRuleException('The selected service does not belong to this courier.', 404);
        }

        if ($service->shipments()->exists()) {
            throw new DomainRuleException(
                'Cannot delete a courier service referenced by existing shipments. Mark it inactive instead.',
                422,
            );
        }

        $service->delete();
    }
}
