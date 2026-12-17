<?php

namespace App\Policies;

use App\Models\Courier;
use App\Models\User;

class CourierPolicy
{
    public function view(User $user, Courier $courier): bool
    {
        return $courier->user_id === $user->id;
    }

    public function update(User $user, Courier $courier): bool
    {
        return $courier->user_id === $user->id;
    }

    public function delete(User $user, Courier $courier): bool
    {
        return $courier->user_id === $user->id;
    }
}
