<?php

namespace App\Models;

use App\Enums\ShipmentStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Shipment extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'sender_id',
        'recipient_id',
        'courier_id',
        'courier_service_id',
        'tracking_number',
        'sender_snapshot',
        'recipient_snapshot',
        'recipient_name',
        'recipient_phone',
        'service_snapshot',
        'weight',
        'package_type',
        'dimensions',
        'shipping_cost',
        'status',
        'issued_at',
        'cancelled_at',
        'cancellation_reason',
        'notes',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sender_snapshot' => 'array',
            'recipient_snapshot' => 'array',
            'service_snapshot' => 'array',
            'dimensions' => 'array',
            'weight' => 'decimal:3',
            'shipping_cost' => 'decimal:2',
            'status' => ShipmentStatus::class,
            'issued_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(Sender::class);
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(Recipient::class);
    }

    public function courier(): BelongsTo
    {
        return $this->belongsTo(Courier::class);
    }

    public function courierService(): BelongsTo
    {
        return $this->belongsTo(CourierService::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(ShipmentItem::class)->orderBy('id');
    }

    public function events(): HasMany
    {
        return $this->hasMany(ShipmentEvent::class)->orderBy('created_at')->orderBy('id');
    }

    public function printLogs(): HasMany
    {
        return $this->hasMany(PrintLog::class)->orderByDesc('created_at')->orderByDesc('id');
    }
}
