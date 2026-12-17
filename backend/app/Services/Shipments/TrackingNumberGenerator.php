<?php

namespace App\Services\Shipments;

use Carbon\CarbonImmutable;
use DateTimeInterface;
use Illuminate\Support\Facades\DB;

class TrackingNumberGenerator
{
    public function generate(?DateTimeInterface $date = null): string
    {
        $timezone = (string) config('app.timezone', 'Asia/Jakarta');
        $issueDate = ($date ? CarbonImmutable::instance($date) : CarbonImmutable::now())
            ->setTimezone($timezone)
            ->toDateString();
        $compactDate = str_replace('-', '', $issueDate);

        // Single atomic PostgreSQL upsert avoids first-of-day race conditions and locks the row per date.
        $row = DB::selectOne(
            'INSERT INTO daily_tracking_sequences (sequence_date, last_value, updated_at)
             VALUES (?, 1, NOW())
             ON CONFLICT (sequence_date)
             DO UPDATE SET last_value = daily_tracking_sequences.last_value + 1, updated_at = NOW()
             RETURNING last_value',
            [$issueDate],
        );

        $sequence = str_pad((string) $row->last_value, 5, '0', STR_PAD_LEFT);

        return "SF-{$compactDate}-{$sequence}";
    }
}
