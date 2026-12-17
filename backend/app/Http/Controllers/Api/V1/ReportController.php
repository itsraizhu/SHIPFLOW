<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Reports\ReportFilterRequest;
use App\Http\Resources\Api\V1\ShipmentResource;
use App\Services\Reports\ReportService;
use App\Services\Settings\UserSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class ReportController extends Controller
{
    public function __construct(
        private readonly ReportService $reportService,
        private readonly UserSettingsService $settingsService,
    ) {}

    public function summary(ReportFilterRequest $request): JsonResponse
    {
        $filters = $this->withResolvedLocale($request);
        $summary = $this->reportService->getSummary($request->user(), $filters);

        return response()->json([
            'data' => $summary,
        ]);
    }

    public function shipments(ReportFilterRequest $request): JsonResponse
    {
        $paginator = $this->reportService->paginateShipments($request->user(), $request->validated());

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

    public function exportCsv(ReportFilterRequest $request): Response
    {
        $filters = $this->withResolvedLocale($request);
        $csv = $this->reportService->generateCsv($request->user(), $filters);
        $filename = sprintf('SHIPFLOW-shipments-report-%s.csv', now()->format('Ymd-His'));

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }

    public function exportPdf(ReportFilterRequest $request): Response
    {
        $filters = $this->withResolvedLocale($request);
        $pdf = $this->reportService->generatePdf($request->user(), $filters);
        $filename = sprintf('SHIPFLOW-shipments-report-%s.pdf', now()->format('Ymd-His'));

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function withResolvedLocale(ReportFilterRequest $request): array
    {
        $validated = $request->validated();
        if (empty($validated['locale'])) {
            $settings = $this->settingsService->getForUser($request->user());
            $validated['locale'] = $settings['locale'] ?? 'en';
        }

        return $validated;
    }
}
