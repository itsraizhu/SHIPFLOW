@php
  $isId = ($locale ?? 'en') === 'id';
  $statusLabels = $isId ? [
    'draft' => 'Draf',
    'ready_to_print' => 'Siap Cetak',
    'printed' => 'Dicetak',
    'packed' => 'Dikemas',
    'shipped' => 'Dikirim',
    'cancelled' => 'Dibatalkan',
  ] : [
    'draft' => 'Draft',
    'ready_to_print' => 'Ready to print',
    'printed' => 'Printed',
    'packed' => 'Packed',
    'shipped' => 'Shipped',
    'cancelled' => 'Cancelled',
  ];
@endphp
<!DOCTYPE html>
<html lang="{{ $isId ? 'id' : 'en' }}">
<head>
  <meta charset="UTF-8">
  <title>{{ $isId ? 'Laporan Pengiriman Operasional SHIPFLOW' : 'SHIPFLOW Operational Shipment Report' }}</title>
  <style>
    @page {
      size: 297mm 210mm;
      margin: 12mm;
    }

    body {
      font-family: Helvetica, Arial, sans-serif;
      color: #171b21;
      font-size: 8.5pt;
      margin: 0;
      padding: 0;
    }

    .header-table {
      width: 100%;
      border-collapse: collapse;
      border-bottom: 1.5pt solid #171b21;
      padding-bottom: 4mm;
      margin-bottom: 4mm;
    }

    .title {
      font-size: 14pt;
      font-weight: bold;
      margin: 0;
    }

    .subtitle {
      font-size: 8pt;
      color: #4b525c;
      margin: 1mm 0 0 0;
    }

    .notice {
      border: 0.8pt solid #854d0e;
      background: #fefce8;
      color: #713f12;
      padding: 2.2mm 3mm;
      font-size: 7.5pt;
      margin-bottom: 4mm;
    }

    .summary-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 5mm;
    }

    .summary-table td {
      border: 0.7pt solid #d6d3cd;
      padding: 2.2mm 3mm;
      vertical-align: top;
    }

    .metric-label {
      font-size: 6.8pt;
      text-transform: uppercase;
      color: #4b525c;
      margin: 0;
    }

    .metric-value {
      font-family: "Courier New", Courier, monospace;
      font-size: 11pt;
      font-weight: bold;
      margin: 1mm 0 0 0;
    }

    h2 {
      font-size: 9.5pt;
      margin: 4mm 0 2mm 0;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
    }

    .data-table th {
      background: #f1efe9;
      border: 0.6pt solid #9ca3af;
      padding: 1.8mm 2mm;
      text-align: left;
      font-size: 7.2pt;
      font-weight: bold;
    }

    .data-table td {
      border: 0.5pt solid #d6d3cd;
      padding: 1.6mm 2mm;
      font-size: 7.4pt;
      vertical-align: top;
    }

    .mono {
      font-family: "Courier New", Courier, monospace;
    }

    .right {
      text-align: right;
    }
  </style>
</head>
<body>
  <table class="header-table">
    <tr>
      <td>
        <p class="title">{{ $isId ? 'Laporan Pengiriman Operasional SHIPFLOW' : 'SHIPFLOW Operational Shipment Report' }}</p>
        <p class="subtitle">
          {{ $isId ? 'Operator' : 'Operator' }}: {{ $operator->name }} ({{ $operator->email }}) | {{ $isId ? 'Dibuat' : 'Generated' }}: {{ $generatedAt }}
        </p>
      </td>
      <td class="right">
        <p class="subtitle">
          {{ $isId ? 'Rentang tanggal' : 'Date range' }}: {{ $filters['date_from'] ?? ($isId ? 'Semua' : 'All') }} {{ $isId ? 's/d' : 'to' }} {{ $filters['date_to'] ?? ($isId ? 'Semua' : 'All') }}
          @if(!empty($filters['status'])) | Status: {{ $statusLabels[$filters['status']] ?? $filters['status'] }} @endif
        </p>
      </td>
    </tr>
  </table>

  <div class="notice">
    @if($isId)
      <strong>Catatan Internal SHIPFLOW:</strong> Nomor pelacakan (SF-YYYYMMDD-XXXXX) hanya pengenal internal. Seluruh angka ongkos kirim adalah catatan input pengguna dan bukan tarif resmi atau tagihan kurir.
    @else
      <strong>Internal SHIPFLOW Records:</strong> Tracking numbers (SF-YYYYMMDD-XXXXX) are internal identifiers only. All shipping-cost figures are user-entered records and not live courier quotations or carrier invoices.
    @endif
  </div>

  <table class="summary-table">
    <tr>
      <td>
        <p class="metric-label">{{ $isId ? 'Pengiriman Cocok' : 'Matching Shipments' }}</p>
        <p class="metric-value">{{ $summary['totals']['total'] }}</p>
        <p class="subtitle">
          {{ $isId ? 'Terbit' : 'Issued' }}: {{ $summary['totals']['issued'] }} |
          {{ $isId ? 'Draf' : 'Draft' }}: {{ $summary['totals']['draft'] }} |
          {{ $isId ? 'Dibatalkan' : 'Cancelled' }}: {{ $summary['totals']['cancelled'] }}
        </p>
      </td>
      <td>
        <p class="metric-label">{{ $isId ? 'Rincian Status' : 'Lifecycle Breakdown' }}</p>
        <p class="subtitle">
          {{ $isId ? 'Siap Cetak' : 'Ready' }}: {{ $summary['totals']['ready_to_print'] }} |
          {{ $isId ? 'Dicetak' : 'Printed' }}: {{ $summary['totals']['printed'] }} |
          {{ $isId ? 'Dikemas' : 'Packed' }}: {{ $summary['totals']['packed'] }} |
          {{ $isId ? 'Dikirim' : 'Shipped' }}: {{ $summary['totals']['shipped'] }}
        </p>
      </td>
      <td>
        <p class="metric-label">{{ $isId ? 'Berat Paket Tercatat (Aktif)' : 'Recorded Package Weight (Active)' }}</p>
        <p class="metric-value">{{ number_format($summary['totals']['active_weight_kg'], 2) }} kg</p>
      </td>
      <td>
        <p class="metric-label">{{ $isId ? 'Ongkos Kirim Input Pengguna (Aktif)' : 'User-Entered Shipping Cost (Active)' }}</p>
        <p class="metric-value">{{ number_format($summary['totals']['recorded_shipping_cost'], 2) }}</p>
        <p class="subtitle">
          {{ $isId ? 'Permintaan cetak' : 'Print requests' }}: {{ $summary['totals']['print_requests_count'] }} ({{ $summary['totals']['printed_copies_count'] }} {{ $isId ? 'salinan' : 'copies' }})
        </p>
      </td>
    </tr>
  </table>

  @if(count($summary['by_courier']) > 0)
    <h2>{{ $isId ? 'Distribusi Kurir Terkonfigurasi' : 'Configured Courier Distribution' }}</h2>
    <table class="data-table">
      <thead>
        <tr>
          <th>{{ $isId ? 'Kurir' : 'Courier' }}</th>
          <th>{{ $isId ? 'Kode' : 'Code' }}</th>
          <th class="right">{{ $isId ? 'Pengiriman' : 'Shipments' }}</th>
          <th class="right">{{ $isId ? 'Porsi' : 'Share' }}</th>
          <th class="right">{{ $isId ? 'Berat Tercatat (kg)' : 'Recorded Weight (kg)' }}</th>
          <th class="right">{{ $isId ? 'Ongkir Input Pengguna' : 'User-Entered Cost' }}</th>
        </tr>
      </thead>
      <tbody>
        @foreach($summary['by_courier'] as $row)
          <tr>
            <td>{{ $row['courier_name'] }}</td>
            <td class="mono">{{ $row['courier_code'] }}</td>
            <td class="mono right">{{ $row['shipments_count'] }}</td>
            <td class="mono right">{{ number_format($row['share_percent'], 1) }}%</td>
            <td class="mono right">{{ number_format($row['total_weight_kg'], 2) }}</td>
            <td class="mono right">{{ number_format($row['recorded_shipping_cost'], 2) }}</td>
          </tr>
        @endforeach
      </tbody>
    </table>
  @endif

  <h2>{{ $isId ? 'Daftar Pengiriman' : 'Shipment Records' }} ({{ $shipments->count() }})</h2>
  @if($summary['totals']['total'] > $shipments->count())
    <div class="notice">
      @if($isId)
        Menampilkan {{ $shipments->count() }} pengiriman terbaru dari total {{ $summary['totals']['total'] }} data yang cocok. Ekspor CSV untuk mengunduh seluruh baris tanpa batas.
      @else
        Showing latest {{ $shipments->count() }} of {{ $summary['totals']['total'] }} matching shipments. Export CSV for the complete unpaginated dataset.
      @endif
    </div>
  @endif
  @if($shipments->isEmpty())
    <p class="subtitle">{{ $isId ? 'Tidak ada data pengiriman yang cocok dengan filter laporan.' : 'No shipment records matched the selected report filters.' }}</p>
  @else
    <table class="data-table">
      <thead>
        <tr>
          <th>{{ $isId ? 'Resi / ID' : 'Tracking / ID' }}</th>
          <th>{{ $isId ? 'Tanggal' : 'Date' }}</th>
          <th>{{ $isId ? 'Penerima' : 'Recipient' }}</th>
          <th>{{ $isId ? 'Tujuan' : 'Destination' }}</th>
          <th>{{ $isId ? 'Kurir / Layanan' : 'Courier / Service' }}</th>
          <th class="right">{{ $isId ? 'Berat (kg)' : 'Weight (kg)' }}</th>
          <th class="right">{{ $isId ? 'Ongkir Tercatat' : 'User-Entered Cost' }}</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        @foreach($shipments as $shipment)
          <tr>
            <td class="mono">{{ $shipment->tracking_number ?? ($isId ? 'Draf #' : 'Draft #').$shipment->id }}</td>
            <td class="mono">{{ $shipment->created_at?->format('Y-m-d') }}</td>
            <td>{{ $shipment->recipient_snapshot['name'] ?? '' }}</td>
            <td>{{ $shipment->recipient_snapshot['city'] ?? '' }}, {{ $shipment->recipient_snapshot['province'] ?? '' }}</td>
            <td>{{ $shipment->service_snapshot['courier_name'] ?? '' }} ({{ $shipment->service_snapshot['courier_code'] ?? '' }})</td>
            <td class="mono right">{{ number_format((float) $shipment->weight, 2) }}</td>
            <td class="mono right">{{ $shipment->shipping_cost !== null ? number_format((float) $shipment->shipping_cost, 2) : '-' }}</td>
            <td>{{ $statusLabels[$shipment->status->value] ?? $shipment->status->value }}</td>
          </tr>
        @endforeach
      </tbody>
    </table>
  @endif
</body>
</html>
