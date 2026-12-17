import fs from 'node:fs';
import { PNG } from 'pngjs';
import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from '@zxing/library';

function decodeDataUri(dataUri, formats) {
  const base64 = dataUri.replace(/^data:image\/png;base64,/, '');
  const buffer = Buffer.from(base64, 'base64');
  const png = PNG.sync.read(buffer);

  const luminance = new Uint8ClampedArray(png.width * png.height);
  for (let i = 0, j = 0; i < png.data.length; i += 4, j += 1) {
    const r = png.data[i];
    const g = png.data[i + 1];
    const b = png.data[i + 2];
    const a = png.data[i + 3];
    // Alpha-blend transparent pixels onto white background so monochrome glyphs stay crisp.
    const alpha = a / 255;
    const blendedR = Math.round(r * alpha + 255 * (1 - alpha));
    const blendedG = Math.round(g * alpha + 255 * (1 - alpha));
    const blendedB = Math.round(b * alpha + 255 * (1 - alpha));
    luminance[j] = Math.round(0.299 * blendedR + 0.587 * blendedG + 0.114 * blendedB);
  }

  const source = new RGBLuminanceSource(luminance, png.width, png.height);
  const bitmap = new BinaryBitmap(new HybridBinarizer(source));
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, formats);
  hints.set(DecodeHintType.TRY_HARDER, true);

  const reader = new MultiFormatReader();
  const result = reader.decode(bitmap, hints);

  return {
    text: result.getText(),
    format: BarcodeFormat[result.getBarcodeFormat()],
    width: png.width,
    height: png.height,
  };
}

const rawInput = fs.readFileSync(0, 'utf8').trim();
const input = JSON.parse(rawInput);

const output = {};
if (input.barcodeDataUri) {
  output.barcode = decodeDataUri(input.barcodeDataUri, [BarcodeFormat.CODE_128]);
}
if (input.qrDataUri) {
  output.qr = decodeDataUri(input.qrDataUri, [BarcodeFormat.QR_CODE]);
}

process.stdout.write(`${JSON.stringify(output)}\n`);
