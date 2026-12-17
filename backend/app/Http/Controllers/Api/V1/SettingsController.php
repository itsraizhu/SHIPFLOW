<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Settings\UpdateSettingsRequest;
use App\Services\Settings\UserSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    public function __construct(private readonly UserSettingsService $settingsService) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'data' => [
                'settings' => $this->settingsService->getForUser($request->user()),
            ],
        ]);
    }

    public function update(UpdateSettingsRequest $request): JsonResponse
    {
        $settings = $this->settingsService->updateForUser(
            $request->user(),
            $request->validated(),
        );

        return response()->json([
            'message' => 'Preferences saved.',
            'data' => [
                'settings' => $settings,
            ],
        ]);
    }
}
