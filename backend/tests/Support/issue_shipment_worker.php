<?php

declare(strict_types=1);

use App\Models\Shipment;
use App\Services\Shipments\ShipmentService;
use Illuminate\Contracts\Console\Kernel;

require __DIR__.'/../../vendor/autoload.php';

$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$shipmentId = (int) ($argv[1] ?? 0);
if ($shipmentId <= 0) {
    fwrite(STDERR, "Invalid shipment ID.\n");
    exit(2);
}

try {
    $shipment = Shipment::query()->with('user')->findOrFail($shipmentId);
    $issued = $app->make(ShipmentService::class)->issue($shipment->user, $shipment);
    fwrite(STDOUT, (string) $issued->tracking_number."\n");
    exit(0);
} catch (Throwable $exception) {
    fwrite(STDERR, $exception->getMessage()."\n");
    exit(1);
}
