@php($isId = ($locale ?? 'en') === 'id')
<!DOCTYPE html>
<html lang="{{ $isId ? 'id' : 'en' }}">
<head>
  <meta charset="UTF-8">
  <title>{{ $isId ? 'Label Pengiriman Internal SHIPFLOW' : 'SHIPFLOW Internal Shipping Label' }}</title>
  <style>
    @page {
      size: {{ $paperSize === 'A4' ? '210mm 297mm' : '100mm 150mm' }};
      margin: {{ $paperSize === 'A4' ? '8mm 4mm' : '3mm' }};
    }

    html, body {
      margin: 0;
      padding: 0;
      font-family: Helvetica, Arial, sans-serif;
      color: #000000;
      background: #ffffff;
    }

    .thermal-page {
      width: 94mm;
    }

    .a4-page {
      width: 202mm;
    }

    .a4-header {
      font-size: 7.5pt;
      color: #333333;
      padding-bottom: 3mm;
      border-bottom: 0.5pt solid #888888;
      margin-bottom: 5mm;
    }

    .a4-grid {
      width: 100%;
      border-collapse: collapse;
    }

    .a4-cell {
      width: 100mm;
      vertical-align: top;
      padding: 0 1mm;
    }

    .a4-trim {
      width: 94mm;
      padding: 2mm;
      border: 0.75pt dashed #666666;
    }

    .page-break {
      page-break-after: always;
    }

    .label-frame {
      width: 100%;
      border: 1.4pt solid #000000;
      border-collapse: collapse;
      table-layout: fixed;
    }

    .label-frame td {
      vertical-align: top;
      border-bottom: 0.9pt solid #000000;
      padding: 1.5mm 2.2mm;
    }

    .label-frame tr.no-bottom td {
      border-bottom: none;
    }

    .brand-title {
      font-size: 12.5pt;
      font-weight: bold;
      letter-spacing: 0.5pt;
      margin: 0;
      line-height: 1.05;
    }

    .brand-sub {
      font-size: 5.8pt;
      letter-spacing: 0.4pt;
      margin: 0.5mm 0 0 0;
      text-transform: uppercase;
    }

    .notice-box {
      border: 1.1pt solid #000000;
      background: #000000;
      color: #ffffff;
      padding: 1mm 1.5mm;
      text-align: center;
    }

    .notice-main {
      font-size: 6.8pt;
      font-weight: bold;
      letter-spacing: 0.3pt;
      margin: 0;
    }

    .notice-sub {
      font-size: 5.1pt;
      margin: 0.4mm 0 0 0;
    }

    .meta-table {
      width: 100%;
      border-collapse: collapse;
    }

    .meta-table td {
      border: none;
      padding: 0;
      vertical-align: middle;
    }

    .meta-label {
      font-size: 5.5pt;
      text-transform: uppercase;
      color: #222222;
      margin: 0;
    }

    .meta-value {
      font-size: 8pt;
      font-weight: bold;
      margin: 0.4mm 0 0 0;
    }

    .barcode-wrap {
      text-align: center;
      background: #ffffff;
      padding: 1.2mm 2mm 1mm 2mm;
    }

    .barcode-img {
      display: block;
      margin: 0 auto;
      width: 80mm;
      height: 13.5mm;
    }

    .tracking-text {
      font-family: "Courier New", Courier, monospace;
      font-size: 10pt;
      font-weight: bold;
      letter-spacing: 0.8pt;
      margin: 0.8mm 0 0 0;
    }

    .section-tag {
      font-size: 5.8pt;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.4pt;
      margin: 0 0 0.8mm 0;
    }

    .recipient-name {
      font-size: 9.8pt;
      font-weight: bold;
      margin: 0;
      line-height: 1.15;
    }

    .recipient-phone {
      font-family: "Courier New", Courier, monospace;
      font-size: 8.2pt;
      font-weight: bold;
      margin: 0.5mm 0 0.8mm 0;
    }

    .address-text {
      font-size: 7.8pt;
      margin: 0;
      line-height: 1.22;
    }

    .region-text {
      font-size: 7.3pt;
      margin: 0.6mm 0 0 0;
      line-height: 1.18;
    }

    .postal-pill {
      display: inline-block;
      border: 0.9pt solid #000000;
      padding: 0.3mm 1.5mm;
      font-family: "Courier New", Courier, monospace;
      font-size: 8.2pt;
      font-weight: bold;
      margin-top: 0.8mm;
    }

    .sender-name {
      font-size: 7.8pt;
      font-weight: bold;
      margin: 0;
    }

    .sender-line {
      font-size: 6.8pt;
      margin: 0.4mm 0 0 0;
      line-height: 1.18;
    }

    .items-list {
      margin: 0.5mm 0 0 0;
      padding-left: 3.5mm;
      font-size: 6.8pt;
      line-height: 1.22;
    }

    .qr-cell {
      width: 23mm;
      text-align: center;
      border-left: 0.9pt solid #000000;
      padding-left: 1.4mm;
    }

    .qr-img {
      width: 19mm;
      height: 19mm;
      display: block;
      margin: 0 auto;
    }

    .qr-caption {
      font-family: "Courier New", Courier, monospace;
      font-size: 5.4pt;
      font-weight: bold;
      margin: 0.6mm 0 0 0;
    }

    .micro-disclaimer {
      font-size: 5.2pt;
      color: #222222;
      margin: 1mm 0 0 0;
      line-height: 1.18;
    }
  </style>
</head>
<body>
@if($paperSize === 'A4')
  @foreach(array_chunk($labels, 2) as $sheetLabels)
    <div class="a4-page {{ !$loop->last ? 'page-break' : '' }}">
      <div class="a4-header">
        @if($isId)
          <strong>Lembar Label A4 SHIPFLOW</strong> | Cetak skala 100% (Ukuran Sebenarnya). Potong mengikuti garis putus-putus untuk label internal 100 x 150 mm.
        @else
          <strong>SHIPFLOW A4 Label Sheet</strong> | Print at 100% scale (Actual Size). Trim along dashed guides for exact 100 x 150 mm internal labels.
        @endif
      </div>
      <table class="a4-grid">
        <tr>
          @foreach($sheetLabels as $label)
            <td class="a4-cell">
              <div class="a4-trim">
                @include('labels.partials.label-card', ['label' => $label, 'locale' => $locale ?? 'en'])
              </div>
            </td>
          @endforeach
          @if(count($sheetLabels) === 1)
            <td class="a4-cell"></td>
          @endif
        </tr>
      </table>
    </div>
  @endforeach
@else
  @foreach($labels as $label)
    <div class="thermal-page {{ !$loop->last ? 'page-break' : '' }}">
      @include('labels.partials.label-card', ['label' => $label, 'locale' => $locale ?? 'en'])
    </div>
  @endforeach
@endif
</body>
</html>
