<?php

namespace App\Services\Labels;

use App\Models\Shipment;
use Endroid\QrCode\Color\Color;
use Endroid\QrCode\Encoding\Encoding;
use Endroid\QrCode\ErrorCorrectionLevel;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\RoundBlockSizeMode;
use Endroid\QrCode\Writer\PngWriter;

class QrCodeGeneratorService
{
    /**
     * @return array{payload: string, data_uri: string}
     */
    public function generateForShipment(Shipment $shipment): array
    {
        $baseUrl = rtrim((string) config('app.frontend_url', 'http://localhost:5173'), '/');
        $payload = $baseUrl.'/shipments/'.$shipment->id.'?ref='.rawurlencode((string) $shipment->tracking_number);

        $qrCode = new QrCode(
            data: $payload,
            encoding: new Encoding('UTF-8'),
            errorCorrectionLevel: ErrorCorrectionLevel::Medium,
            size: 220,
            margin: 14,
            roundBlockSizeMode: RoundBlockSizeMode::Margin,
            foregroundColor: new Color(0, 0, 0),
            backgroundColor: new Color(255, 255, 255),
        );

        $writer = new PngWriter;
        $result = $writer->write($qrCode);

        return [
            'payload' => $payload,
            'data_uri' => $result->getDataUri(),
        ];
    }
}
