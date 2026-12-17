<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\DomainRuleException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\Labels\BulkLabelRequest;
use App\Http\Requests\Api\V1\Labels\SingleLabelRequest;
use App\Models\Shipment;
use App\Services\Labels\LabelDocumentService;
use App\Services\Printing\PrintLogService;
use App\Services\Settings\UserSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class LabelController extends Controller
{
    public function __construct(
        private readonly LabelDocumentService $labelService,
        private readonly PrintLogService $printLogService,
        private readonly UserSettingsService $settingsService,
    ) {}

    public function show(SingleLabelRequest $request, Shipment $shipment): JsonResponse
    {
        Gate::authorize('view', $shipment);

        $settings = $this->settingsService->getForUser($request->user());
        $defaultPaper = $settings['default_paper_size'] ?? LabelDocumentService::PAPER_THERMAL;
        $defaultLocale = $settings['locale'] ?? 'en';
        $paperSize = (string) ($request->validated('paper_size') ?? $defaultPaper);
        $copies = (int) ($request->validated('copies') ?? 1);
        $locale = (string) ($request->validated('locale') ?? $defaultLocale);

        $preview = $this->labelService->buildPreviewPayload($shipment, $paperSize, $copies, $locale);

        return response()->json([
            'data' => $preview,
        ]);
    }

    public function pdf(SingleLabelRequest $request, Shipment $shipment): Response
    {
        Gate::authorize('view', $shipment);

        $settings = $this->settingsService->getForUser($request->user());
        $defaultPaper = $settings['default_paper_size'] ?? LabelDocumentService::PAPER_THERMAL;
        $defaultLocale = $settings['locale'] ?? 'en';
        $paperSize = (string) ($request->validated('paper_size') ?? $defaultPaper);
        $copies = (int) ($request->validated('copies') ?? 1);
        $disposition = (string) ($request->validated('disposition') ?? 'attachment');
        $locale = (string) ($request->validated('locale') ?? $defaultLocale);
        $logAction = (string) ($request->validated('log_action') ?? 'none');

        $pdfBytes = $this->labelService->renderPdf([$shipment], $paperSize, $copies, $locale);

        if ($logAction === 'pdf_download') {
            $this->printLogService->record($request->user(), $shipment, [
                'copies' => $copies,
                'paper_size' => $paperSize,
                'print_method' => 'pdf_download',
                'result' => 'pdf_downloaded',
            ]);
        }

        $filename = sprintf('SHIPFLOW-%s-%s.pdf', $shipment->tracking_number, $paperSize);

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "{$disposition}; filename=\"{$filename}\"",
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }

    public function bulkPdf(BulkLabelRequest $request): Response
    {
        $validated = $request->validated();
        $ids = array_map('intval', $validated['shipment_ids']);

        $shipments = Shipment::query()
            ->with('items')
            ->whereIn('id', $ids)
            ->get()
            ->keyBy('id');

        if ($shipments->count() !== count($ids)) {
            throw new DomainRuleException('One or more selected shipments could not be found.', 404);
        }

        $ordered = collect($ids)->map(function (int $id) use ($shipments): Shipment {
            /** @var Shipment $shipment */
            $shipment = $shipments->get($id);
            Gate::authorize('view', $shipment);
            $this->labelService->assertPrintable($shipment);

            return $shipment;
        });

        $settings = $this->settingsService->getForUser($request->user());
        $defaultPaper = $settings['default_paper_size'] ?? LabelDocumentService::PAPER_THERMAL;
        $defaultLocale = $settings['locale'] ?? 'en';
        $paperSize = (string) ($validated['paper_size'] ?? $defaultPaper);
        $copies = (int) ($validated['copies'] ?? 1);
        $logAction = (string) ($validated['log_action'] ?? 'bulk_pdf_download');
        $locale = (string) ($validated['locale'] ?? $defaultLocale);

        $pdfBytes = $this->labelService->renderPdf($ordered->all(), $paperSize, $copies, $locale);

        if ($logAction !== 'none') {
            $result = $logAction === 'bulk_browser_print' ? 'print_dialog_requested' : 'pdf_downloaded';
            $this->printLogService->recordBulk(
                $request->user(),
                $ordered,
                $paperSize,
                $copies,
                $logAction,
                $result,
            );
        }

        $filename = sprintf('SHIPFLOW-BATCH-%s-%s.pdf', now()->format('Ymd-His'), $paperSize);

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }
}
