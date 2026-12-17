<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Recipients\UpsertRecipientRequest;
use App\Http\Resources\Api\V1\RecipientResource;
use App\Models\Recipient;
use App\Services\Recipients\RecipientService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class RecipientController extends Controller
{
    public function __construct(private readonly RecipientService $recipientService) {}

    public function index(Request $request): JsonResponse
    {
        $paginator = $this->recipientService->paginateForUser(
            $request->user(),
            $request->query('search') !== null ? (string) $request->query('search') : null,
            (int) $request->query('per_page', 15),
        );

        return response()->json([
            'data' => RecipientResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function store(UpsertRecipientRequest $request): JsonResponse
    {
        $recipient = $this->recipientService->create($request->user(), $request->validated());

        return response()->json([
            'message' => 'Recipient saved.',
            'data' => new RecipientResource($recipient),
        ], 201);
    }

    public function show(Recipient $recipient): JsonResponse
    {
        Gate::authorize('view', $recipient);

        return response()->json([
            'data' => new RecipientResource($recipient),
        ]);
    }

    public function update(UpsertRecipientRequest $request, Recipient $recipient): JsonResponse
    {
        Gate::authorize('update', $recipient);

        $updated = $this->recipientService->update($recipient, $request->validated());

        return response()->json([
            'message' => 'Recipient updated.',
            'data' => new RecipientResource($updated),
        ]);
    }

    public function destroy(Recipient $recipient): JsonResponse
    {
        Gate::authorize('delete', $recipient);

        $this->recipientService->delete($recipient);

        return response()->json([
            'message' => 'Recipient deleted.',
        ]);
    }
}
