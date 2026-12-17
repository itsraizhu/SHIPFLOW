<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ShipmentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Shipments\CancelShipmentRequest;
use App\Http\Requests\Api\V1\Shipments\StoreShipmentRequest;
use App\Http\Requests\Api\V1\Shipments\TransitionShipmentStatusRequest;
use App\Http\Requests\Api\V1\Shipments\UpdateShipmentRequest;
use App\Http\Resources\Api\V1\ShipmentResource;
use App\Models\Shipment;
use App\Services\Shipments\ShipmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ShipmentController extends Controller
{
    public function __construct(private readonly ShipmentService $shipmentService) {}

    public function summary(Request $request): JsonResponse
    {
        $summary = $this->shipmentService->summaryForUser($request->user());

        return response()->json([
            'data' => [
                'counts' => $summary['counts'],
                'directory' => $summary['directory'],
                'recent_shipments' => ShipmentResource::collection($summary['recent_shipments']),
            ],
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:160'],
            'status' => ['nullable', 'string'],
            'courier_id' => ['nullable', 'integer'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:50'],
        ]);

        $paginator = $this->shipmentService->paginateForUser($request->user(), $validated);

        return response()->json([
            'data' => ShipmentResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function store(StoreShipmentRequest $request): JsonResponse
    {
        $shipment = $this->shipmentService->create($request->user(), $request->validated());

        return response()->json([
            'message' => $shipment->tracking_number
                ? "Shipment created and issued ({$shipment->tracking_number})."
                : 'Draft shipment saved.',
            'data' => new ShipmentResource($shipment),
        ], 201);
    }

    public function show(Shipment $shipment): JsonResponse
    {
        Gate::authorize('view', $shipment);

        return response()->json([
            'data' => new ShipmentResource($shipment->load(['items', 'events'])),
        ]);
    }

    public function update(UpdateShipmentRequest $request, Shipment $shipment): JsonResponse
    {
        Gate::authorize('update', $shipment);

        $updated = $this->shipmentService->updateDraft($request->user(), $shipment, $request->validated());

        return response()->json([
            'message' => 'Draft shipment updated.',
            'data' => new ShipmentResource($updated),
        ]);
    }

    public function destroy(Shipment $shipment): JsonResponse
    {
        Gate::authorize('delete', $shipment);

        $this->shipmentService->deleteDraft($shipment);

        return response()->json([
            'message' => 'Draft shipment deleted.',
        ]);
    }

    public function issue(Request $request, Shipment $shipment): JsonResponse
    {
        Gate::authorize('issue', $shipment);

        $issued = $this->shipmentService->issue($request->user(), $shipment);

        return response()->json([
            'message' => "Tracking number {$issued->tracking_number} issued.",
            'data' => new ShipmentResource($issued),
        ]);
    }

    public function transitionStatus(
        TransitionShipmentStatusRequest $request,
        Shipment $shipment,
    ): JsonResponse {
        Gate::authorize('transition', $shipment);

        $validated = $request->validated();
        $updated = $this->shipmentService->transitionStatus(
            $request->user(),
            $shipment,
            ShipmentStatus::from($validated['status']),
            $validated['note'] ?? null,
        );

        return response()->json([
            'message' => 'Shipment status updated.',
            'data' => new ShipmentResource($updated),
        ]);
    }

    public function cancel(CancelShipmentRequest $request, Shipment $shipment): JsonResponse
    {
        Gate::authorize('cancel', $shipment);

        $cancelled = $this->shipmentService->cancel(
            $request->user(),
            $shipment,
            $request->validated('reason'),
        );

        return response()->json([
            'message' => 'Shipment cancelled.',
            'data' => new ShipmentResource($cancelled),
        ]);
    }
}
