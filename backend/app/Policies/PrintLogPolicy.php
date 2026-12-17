<?php

namespace App\Policies;

use App\Models\PrintLog;
use App\Models\User;

class PrintLogPolicy
{
    public function view(User $user, PrintLog $printLog): bool
    {
        return $printLog->user_id === $user->id;
    }
}
