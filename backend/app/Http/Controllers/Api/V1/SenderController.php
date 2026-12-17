<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Senders\UpsertSenderRequest;
use App\Http\Resources\Api\V1\SenderResource;
use App\Models\Sender;
use App\Services\Senders\SenderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SenderController extends Controller
{
    public function __construct(private readonly SenderService $senderService) {}

    public function index(Request $request): JsonResponse
    {
        $senders = $this->senderService->listForUser($request->user());

        return response()->json([
            'data' => SenderResource::collection($senders),
        ]);
    }

    public function store(UpsertSenderRequest $request): JsonResponse
    {
        $sender = $this->senderService->create($request->user(), $request->validated());

        return response()->json([
            'message' => 'Sender profile created.',
            'data' => new SenderResource($sender),
        ], 201);
    }

    public function show(Sender $sender): JsonResponse
    {
        Gate::authorize('view', $sender);

        return response()->json([
            'data' => new SenderResource($sender),
        ]);
    }

    public function update(UpsertSenderRequest $request, Sender $sender): JsonResponse
    {
        Gate::authorize('update', $sender);

        $updated = $this->senderService->update($request->user(), $sender, $request->validated());

        return response()->json([
            'message' => 'Sender profile updated.',
            'data' => new SenderResource($updated),
        ]);
    }

    public function destroy(Request $request, Sender $sender): JsonResponse
    {
        Gate::authorize('delete', $sender);

        $this->senderService->delete($request->user(), $sender);

        return response()->json([
            'message' => 'Sender profile deleted.',
        ]);
    }
}
