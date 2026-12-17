<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CourierController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\LabelController;
use App\Http\Controllers\Api\V1\PrintLogController;
use App\Http\Controllers\Api\V1\RecipientController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SenderController;
use App\Http\Controllers\Api\V1\SettingsController;
use App\Http\Controllers\Api\V1\ShipmentController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', HealthController::class);

    Route::prefix('auth')->group(function (): void {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth');

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::get('/me', [AuthController::class, 'me']);
        });
    });

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/settings', [SettingsController::class, 'show']);
        Route::put('/settings', [SettingsController::class, 'update']);

        Route::get('/senders', [SenderController::class, 'index']);
        Route::post('/senders', [SenderController::class, 'store']);
        Route::get('/senders/{sender}', [SenderController::class, 'show']);
        Route::put('/senders/{sender}', [SenderController::class, 'update']);
        Route::delete('/senders/{sender}', [SenderController::class, 'destroy']);

        Route::get('/recipients', [RecipientController::class, 'index']);
        Route::post('/recipients', [RecipientController::class, 'store']);
        Route::get('/recipients/{recipient}', [RecipientController::class, 'show']);
        Route::put('/recipients/{recipient}', [RecipientController::class, 'update']);
        Route::delete('/recipients/{recipient}', [RecipientController::class, 'destroy']);

        Route::get('/couriers', [CourierController::class, 'index']);
        Route::post('/couriers', [CourierController::class, 'store']);
        Route::get('/couriers/{courier}', [CourierController::class, 'show']);
        Route::put('/couriers/{courier}', [CourierController::class, 'update']);
        Route::delete('/couriers/{courier}', [CourierController::class, 'destroy']);
        Route::get('/couriers/{courier}/services', [CourierController::class, 'indexServices']);
        Route::post('/couriers/{courier}/services', [CourierController::class, 'storeService']);
        Route::put('/couriers/{courier}/services/{service}', [CourierController::class, 'updateService']);
        Route::delete('/couriers/{courier}/services/{service}', [CourierController::class, 'destroyService']);

        Route::get('/shipments/summary', [ShipmentController::class, 'summary']);
        Route::post('/shipments/bulk-label', [LabelController::class, 'bulkPdf']);
        Route::get('/shipments', [ShipmentController::class, 'index']);
        Route::post('/shipments', [ShipmentController::class, 'store']);
        Route::get('/shipments/{shipment}', [ShipmentController::class, 'show']);
        Route::put('/shipments/{shipment}', [ShipmentController::class, 'update']);
        Route::delete('/shipments/{shipment}', [ShipmentController::class, 'destroy']);
        Route::post('/shipments/{shipment}/issue', [ShipmentController::class, 'issue']);
        Route::post('/shipments/{shipment}/status', [ShipmentController::class, 'transitionStatus']);
        Route::post('/shipments/{shipment}/cancel', [ShipmentController::class, 'cancel']);
        Route::get('/shipments/{shipment}/label', [LabelController::class, 'show']);
        Route::get('/shipments/{shipment}/label/pdf', [LabelController::class, 'pdf']);

        Route::get('/print-logs', [PrintLogController::class, 'index']);
        Route::post('/print-logs', [PrintLogController::class, 'store']);

        Route::get('/reports/summary', [ReportController::class, 'summary']);
        Route::get('/reports/shipments', [ReportController::class, 'shipments']);
        Route::get('/reports/shipments/export/csv', [ReportController::class, 'exportCsv']);
        Route::get('/reports/shipments/export/pdf', [ReportController::class, 'exportPdf']);
    });
});
