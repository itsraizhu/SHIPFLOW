<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Couriers\StoreCourierRequest;
use App\Http\Requests\Api\V1\Couriers\UpdateCourierRequest;
use App\Http\Requests\Api\V1\Couriers\UpsertCourierServiceRequest;
use App\Http\Resources\Api\V1\CourierResource;
use App\Http\Resources\Api\V1\CourierServiceResource;
use App\Models\Courier;
use App\Models\CourierService;
use App\Services\Couriers\CourierServiceManager;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class CourierController extends Controller
{
    public function __construct(private readonly CourierServiceManager $courierManager) {}

    public function index(Request $request): JsonResponse
    {
        $activeOnly = filter_var($request->query('active_only', false), FILTER_VALIDATE_BOOLEAN);
        $couriers = $this->courierManager->listForUser($request->user(), $activeOnly);

        return response()->json([
            'data' => CourierResource::collection($couriers),
        ]);
    }

    public function store(StoreCourierRequest $request): JsonResponse
    {
        $courier = $this->courierManager->createCourier($request->user(), $request->validated());

        return response()->json([
            'message' => 'Courier created.',
            'data' => new CourierResource($courier),
        ], 201);
    }

    public function show(Courier $courier): JsonResponse
    {
        Gate::authorize('view', $courier);

        return response()->json([
            'data' => new CourierResource($courier->load('services')),
        ]);
    }

    public function update(UpdateCourierRequest $request, Courier $courier): JsonResponse
    {
        Gate::authorize('update', $courier);

        $updated = $this->courierManager->updateCourier($courier, $request->validated());

        return response()->json([
            'message' => 'Courier updated.',
            'data' => new CourierResource($updated),
        ]);
    }

    public function destroy(Courier $courier): JsonResponse
    {
        Gate::authorize('delete', $courier);

        $this->courierManager->deleteCourier($courier);

        return response()->json([
            'message' => 'Courier deleted.',
        ]);
    }

    public function indexServices(Courier $courier): JsonResponse
    {
        Gate::authorize('view', $courier);

        return response()->json([
            'data' => CourierServiceResource::collection($this->courierManager->listServices($courier)),
        ]);
    }

    public function storeService(UpsertCourierServiceRequest $request, Courier $courier): JsonResponse
    {
        Gate::authorize('update', $courier);

        $service = $this->courierManager->createService($courier, $request->validated());

        return response()->json([
            'message' => 'Courier service created.',
            'data' => new CourierServiceResource($service),
        ], 201);
    }

    public function updateService(
        UpsertCourierServiceRequest $request,
        Courier $courier,
        CourierService $service,
    ): JsonResponse {
        Gate::authorize('update', $courier);

        $updated = $this->courierManager->updateService($courier, $service, $request->validated());

        return response()->json([
            'message' => 'Courier service updated.',
            'data' => new CourierServiceResource($updated),
        ]);
    }

    public function destroyService(Courier $courier, CourierService $service): JsonResponse
    {
        Gate::authorize('update', $courier);

        $this->courierManager->deleteService($courier, $service);

        return response()->json([
            'message' => 'Courier service deleted.',
        ]);
    }
}
