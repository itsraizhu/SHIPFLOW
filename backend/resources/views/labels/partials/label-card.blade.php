@php($isId = ($locale ?? 'en') === 'id')
<table class="label-frame">
  <tr>
    <td>
      <table class="meta-table">
        <tr>
          <td style="width: 44%;">
            <p class="brand-title">SHIPFLOW</p>
            <p class="brand-sub">{{ $isId ? 'Administrasi Paket' : 'Parcel Administration' }}</p>
          </td>
          <td style="width: 56%;">
            <div class="notice-box">
              <p class="notice-main">{{ $isId ? 'LABEL INTERNAL SHIPFLOW' : 'INTERNAL SHIPFLOW LABEL' }}</p>
              <p class="notice-sub">{{ $isId ? 'BUKAN RESI RESMI KURIR' : 'NOT AN OFFICIAL COURIER WAYBILL' }}</p>
            </div>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <tr>
    <td>
      <table class="meta-table">
        <tr>
          <td style="width: 44%;">
            <p class="meta-label">{{ $isId ? 'Kurir' : 'Courier' }}</p>
            <p class="meta-value">{{ $label['courier_name'] }} [{{ $label['courier_code'] }}]</p>
          </td>
          <td style="width: 30%;">
            <p class="meta-label">{{ $isId ? 'Layanan' : 'Service' }}</p>
            <p class="meta-value">
              {{ $label['service_name'] }}@if($label['service_code']) [{{ $label['service_code'] }}]@endif
            </p>
          </td>
          <td style="width: 26%; text-align: right;">
            <p class="meta-label">{{ $label['issue_date'] }}</p>
            <p class="meta-value">{{ $label['weight_label'] }}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <tr>
    <td style="padding: 1.5mm 2mm;">
      <div class="barcode-wrap">
        <img
          src="{{ $label['barcode_png_data_uri'] }}"
          alt="{{ $isId ? 'Barcode pelacakan internal' : 'Internal tracking barcode' }} {{ $label['tracking_number'] }}"
          class="barcode-img"
        >
        <p class="tracking-text">{{ $label['tracking_number'] }}</p>
      </div>
    </td>
  </tr>

  <tr>
    <td>
      <p class="section-tag">{{ $isId ? 'Penerima / Tujuan' : 'Recipient / Destination' }}</p>
      <p class="recipient-name">{{ $label['recipient']['name'] }}</p>
      <p class="recipient-phone">{{ $label['recipient']['phone'] }}</p>
      <p class="address-text">{{ $label['recipient']['address'] }}</p>
      <p class="region-text">{{ $label['recipient']['region_line'] }}</p>
      <p class="region-text">
        {{ $label['recipient']['province'] }}
        <span class="postal-pill">{{ $label['recipient']['postal_code'] }}</span>
      </p>
    </td>
  </tr>

  <tr>
    <td>
      <p class="section-tag">{{ $isId ? 'Pengirim / Asal' : 'Sender / Origin' }}</p>
      <p class="sender-name">{{ $label['sender']['name'] }} ({{ $label['sender']['phone'] }})</p>
      <p class="sender-line">{{ $label['sender']['address'] }}</p>
      <p class="sender-line">{{ $label['sender']['region_line'] }} {{ $label['sender']['postal_code'] }}</p>
    </td>
  </tr>

  <tr class="no-bottom">
    <td style="padding: 1.8mm 2.2mm;">
      <table class="meta-table">
        <tr>
          <td style="padding-right: 2mm;">
            <p class="section-tag">{{ $isId ? 'Paket' : 'Package' }} ({{ $label['package_type'] }})</p>
            @if($label['dimensions_label'])
              <p class="sender-line">Dim: {{ $label['dimensions_label'] }}</p>
            @endif
            @if(count($label['items_summary']) > 0)
              <ul class="items-list">
                @foreach($label['items_summary'] as $itemLine)
                  <li>{{ $itemLine }}</li>
                @endforeach
              </ul>
              @if($label['remaining_items_count'] > 0)
                <p class="sender-line">+{{ $label['remaining_items_count'] }} {{ $isId ? 'barang lainnya' : 'more item(s)' }}</p>
              @endif
            @endif
            @if($label['notes'])
              <p class="sender-line"><strong>{{ $isId ? 'Catatan:' : 'Note:' }}</strong> {{ $label['notes'] }}</p>
            @endif
            <p class="micro-disclaimer">
              @if($isId)
                ID pelacakan internal SHIPFLOW. Tidak berlaku di portal resmi Shopee, Tokopedia, JNE, atau J&amp;T.
              @else
                Internal SHIPFLOW tracking ID. Not valid on official Shopee, Tokopedia, JNE, or J&amp;T portals.
              @endif
            </p>
          </td>
          <td class="qr-cell">
            <img
              src="{{ $label['qr_png_data_uri'] }}"
              alt="{{ $isId ? 'Kode QR referensi internal untuk' : 'Internal reference QR code for' }} {{ $label['tracking_number'] }}"
              class="qr-img"
            >
            <p class="qr-caption">{{ $isId ? 'PINDAI REF' : 'SCAN REF' }}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
