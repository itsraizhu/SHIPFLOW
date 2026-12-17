<?php

namespace App\Services\Labels;

use Picqer\Barcode\BarcodeGenerator;
use Picqer\Barcode\BarcodeGeneratorPNG;
use RuntimeException;

class BarcodeGeneratorService
{
    public function generateCode128PngDataUri(string $trackingNumber): string
    {
        $generator = new BarcodeGeneratorPNG;
        $generator->useGd();

        $rawPng = $generator->getBarcode(
            $trackingNumber,
            BarcodeGenerator::TYPE_CODE_128,
            2,
            68,
            [0, 0, 0],
        );

        $paddedPng = $this->addWhiteQuietZone($rawPng, horizontalPad: 24, verticalPad: 12);

        return 'data:image/png;base64,'.base64_encode($paddedPng);
    }

    private function addWhiteQuietZone(string $rawPng, int $horizontalPad, int $verticalPad): string
    {
        $source = @imagecreatefromstring($rawPng);
        if ($source === false) {
            throw new RuntimeException('Failed to read generated barcode PNG.');
        }

        $srcWidth = imagesx($source);
        $srcHeight = imagesy($source);
        $destWidth = $srcWidth + ($horizontalPad * 2);
        $destHeight = $srcHeight + ($verticalPad * 2);

        $canvas = imagecreatetruecolor($destWidth, $destHeight);
        if ($canvas === false) {
            imagedestroy($source);
            throw new RuntimeException('Failed to allocate barcode canvas.');
        }

        $white = imagecolorallocate($canvas, 255, 255, 255);
        imagefill($canvas, 0, 0, $white);
        imagecopy($canvas, $source, $horizontalPad, $verticalPad, 0, 0, $srcWidth, $srcHeight);

        ob_start();
        imagepng($canvas, null, 6);
        $output = ob_get_clean();

        imagedestroy($source);
        imagedestroy($canvas);

        if (! is_string($output) || $output === '') {
            throw new RuntimeException('Failed to encode barcode PNG.');
        }

        return $output;
    }
}
