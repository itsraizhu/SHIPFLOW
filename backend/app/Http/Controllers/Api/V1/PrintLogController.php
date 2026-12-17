<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Printing\StorePrintLogRequest;
use App\Http\Resources\Api\V1\PrintLogResource;
use App\Models\Shipment;
use App\Services\Printing\PrintLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class PrintLogController extends Controller
{
    public function __construct(private readonly PrintLogService $printLogService) {}

    public function index(Request $request): JsonResponse
    {
        $paginator = $this->printLogService->paginateForUser($request->user(), $request->query());

        return response()->json([
            'data' => PrintLogResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function store(StorePrintLogRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $shipment = Shipment::query()->findOrFail($validated['shipment_id']);
        Gate::authorize('view', $shipment);

        $log = $this->printLogService->record($request->user(), $shipment, $validated);

        return response()->json([
            'message' => 'Print request recorded.',
            'data' => new PrintLogResource($log),
        ], 201);
    }
}
