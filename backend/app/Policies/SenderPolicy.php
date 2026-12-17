<?php

namespace App\Policies;

use App\Models\Sender;
use App\Models\User;

class SenderPolicy
{
    public function view(User $user, Sender $sender): bool
    {
        return $sender->user_id === $user->id;
    }

    public function update(User $user, Sender $sender): bool
    {
        return $sender->user_id === $user->id;
    }

    public function delete(User $user, Sender $sender): bool
    {
        return $sender->user_id === $user->id;
    }
}
