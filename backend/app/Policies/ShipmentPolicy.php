<?php

namespace App\Policies;

use App\Models\Shipment;
use App\Models\User;

class ShipmentPolicy
{
    public function view(User $user, Shipment $shipment): bool
    {
        return $shipment->user_id === $user->id;
    }

    public function update(User $user, Shipment $shipment): bool
    {
        return $shipment->user_id === $user->id;
    }

    public function delete(User $user, Shipment $shipment): bool
    {
        return $shipment->user_id === $user->id;
    }

    public function issue(User $user, Shipment $shipment): bool
    {
        return $shipment->user_id === $user->id;
    }

    public function transition(User $user, Shipment $shipment): bool
    {
        return $shipment->user_id === $user->id;
    }

    public function cancel(User $user, Shipment $shipment): bool
    {
        return $shipment->user_id === $user->id;
    }
}
