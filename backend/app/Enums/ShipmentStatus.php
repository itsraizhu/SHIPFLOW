<?php

namespace App\Enums;

enum ShipmentStatus: string
{
    case Draft = 'draft';
    case ReadyToPrint = 'ready_to_print';
    case Printed = 'printed';
    case Packed = 'packed';
    case Shipped = 'shipped';
    case Cancelled = 'cancelled';

    public function canEditDraft(): bool
    {
        return $this === self::Draft;
    }

    public function canDeleteDraft(): bool
    {
        return $this === self::Draft;
    }

    public function canIssue(): bool
    {
        return $this === self::Draft;
    }

    public function canCancel(): bool
    {
        return in_array($this, [
            self::Draft,
            self::ReadyToPrint,
            self::Printed,
            self::Packed,
        ], true);
    }

    /**
     * @return list<self>
     */
    public function allowedOperationalTargets(): array
    {
        return match ($this) {
            self::ReadyToPrint => [self::Printed],
            self::Printed => [self::Packed],
            self::Packed => [self::Shipped],
            self::Draft, self::Shipped, self::Cancelled => [],
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $status): string => $status->value, self::cases());
    }
}
