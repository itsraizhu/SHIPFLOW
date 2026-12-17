# SHIPFLOW API Reference

**Base Prefix:** `/api/v1`  
**Content Type:** `application/json` (include `Accept: application/json`, or `Accept: text/csv, application/pdf, application/json` for binary exports)  
**Authentication:** `Authorization: Bearer <sanctum-token>`

## Standard Response Conventions

- **Success (`200` / `201`)**: `{ "message"?: string, "data": ..., "meta"?: PaginationMeta }`
- **Validation / Domain Rule Error (`422`)**: `{ "message": string, "errors"?: Record<string, string[]> }`
- **Unauthenticated (`401`)**: `{ "message": "Unauthenticated." }`
- **Forbidden (`403`)**: `{ "message": "This action is unauthorized." }`
- **Rate Limited (`429`)**: `{ "message": "Too Many Attempts." }`

---

## Live Endpoints (Phases 1, 2, 3 & 5)

### Health & Authentication
- `GET /api/v1/health` (Public)
- `POST /api/v1/auth/register` (Public, `throttle:auth`)
- `POST /api/v1/auth/login` (Public, `throttle:auth`)
- `POST /api/v1/auth/logout` (`auth:sanctum`)
- `GET /api/v1/auth/me` (`auth:sanctum`)

### User Settings (`auth:sanctum`)
- `GET /api/v1/settings` (returns `default_paper_size`, `theme`: `light|dark|system`, and `locale`: `en|id`)
- `PUT /api/v1/settings` (updates `default_paper_size`, `theme`, and/or `locale`)

### Senders (`auth:sanctum`, owner policy enforced)
- `GET /api/v1/senders`
- `POST /api/v1/senders`
- `GET /api/v1/senders/{sender}`
- `PUT /api/v1/senders/{sender}`
- `DELETE /api/v1/senders/{sender}` (returns `422` if linked to shipments)

### Recipients (`auth:sanctum`, owner policy enforced)
- `GET /api/v1/recipients?search=&page=&per_page=`
- `POST /api/v1/recipients`
- `GET /api/v1/recipients/{recipient}`
- `PUT /api/v1/recipients/{recipient}`
- `DELETE /api/v1/recipients/{recipient}` (returns `422` if linked to shipments)

### Couriers & Services (`auth:sanctum`, owner policy enforced)
- `GET /api/v1/couriers?active_only=1`
- `POST /api/v1/couriers`
- `GET /api/v1/couriers/{courier}`
- `PUT /api/v1/couriers/{courier}`
- `DELETE /api/v1/couriers/{courier}` (returns `422` if linked to shipments)
- `GET /api/v1/couriers/{courier}/services`
- `POST /api/v1/couriers/{courier}/services`
- `PUT /api/v1/couriers/{courier}/services/{service}`
- `DELETE /api/v1/couriers/{courier}/services/{service}`

### Shipments & Lifecycle (`auth:sanctum`, owner policy enforced)
- `GET /api/v1/shipments/summary` (live PostgreSQL status counts, directory counts, 5 recent shipments)
- `GET /api/v1/shipments?search=&status=&courier_id=&date_from=&date_to=&page=&per_page=`
- `POST /api/v1/shipments` (saves as `draft` by default, or atomically issues when `issue_now: true`)
- `GET /api/v1/shipments/{shipment}` (includes `items` and chronological `events`)
- `PUT /api/v1/shipments/{shipment}` (draft-only; rejects issued/cancelled with `422`)
- `DELETE /api/v1/shipments/{shipment}` (draft-only; rejects issued/cancelled with `422`)
- `POST /api/v1/shipments/{shipment}/issue` (transactional `SF-YYYYMMDD-XXXXX` issuance, `draft -> ready_to_print`)
- `POST /api/v1/shipments/{shipment}/status` (validated operational progression: `ready_to_print -> printed -> packed -> shipped`)
- `POST /api/v1/shipments/{shipment}/cancel` (requires `reason`, preserves issued `tracking_number` permanently)

### Labels & Print Logs (`auth:sanctum`, owner policy enforced)
- `GET /api/v1/shipments/{shipment}/label?paper_size=100x150mm|A4&copies=1&locale=en|id` (JSON preview with Base64 Code 128 barcode PNG, QR code PNG, label data, and standalone printable HTML honoring `copies` and `locale`)
- `GET /api/v1/shipments/{shipment}/label/pdf?paper_size=100x150mm|A4&copies=1&locale=en|id&log_action=none|pdf_download` (binary `application/pdf` with exact `100 x 150 mm` or `210 x 297 mm` page boxes; records print log when `log_action=pdf_download`)
- `POST /api/v1/shipments/bulk-label` (`{ shipment_ids: number[], paper_size: "100x150mm"|"A4", copies?: number, locale?: "en"|"id" }` -> combined `application/pdf` with 1-up thermal or 2-up A4 layout; records print logs)
- `GET /api/v1/print-logs?shipment_id=&paper_size=&print_method=&page=&per_page=`
- `POST /api/v1/print-logs` (logs `browser_print_dialog`, `pdf_download`, `bulk_pdf_download`, or `bulk_browser_print` with truthful result `print_dialog_requested`, `pdf_downloaded`, or `user_confirmed_printed`; rejects draft and cancelled shipments with `422`)

### Analytics, Reports & Exports (`auth:sanctum`, strictly user-scoped)
Shared optional filters: `date_from` (`YYYY-MM-DD`), `date_to` (`YYYY-MM-DD`, `>= date_from`), `status`, `courier_id`, `search`, `locale` (`en` | `id`).
- `GET /api/v1/reports/summary` (database-backed totals, active/all weights, user-entered recorded shipping cost + explicit `cost_notice`, print counts, `by_date`, `by_courier`, and `recent_activity`)
- `GET /api/v1/reports/shipments?page=&per_page=` (paginated filtered shipment rows)
- `GET /api/v1/reports/shipments/export/csv` (`text/csv; charset=UTF-8`, UTF-8 BOM, CSV formula-injection guard on `=`, `+`, `-`, `@`, explicit `Recorded Shipping Cost (User-Entered)` column)
- `GET /api/v1/reports/shipments/export/pdf` (`application/pdf`, A4 Landscape `297 x 210 mm`, summary KPI strip, user-entered cost notice, courier breakdown, and shipment detail table)

---

## Deferred Endpoints (Phase 4)

- **Phase 4 (Bulk Import)**: `/imports/template`, `/imports/preview`, `/imports/confirm`
