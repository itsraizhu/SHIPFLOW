# SHIPFLOW Testing & Print Verification Guide

## Test Philosophy

- Backend feature tests run against a real PostgreSQL test database (`shipflow_test`) so PostgreSQL constraints, unique indexes, and transactions are verified rather than mocked with SQLite.
- Frontend tests run with Vitest and React Testing Library against jsdom.
- Barcode and QR readability are verified optically using ZXing (`frontend/scripts/decode-barcode-qr.mjs`) invoked directly from `LabelAndPrintApiTest`.
- Web (`npm run build`) and Tauri Desktop (`npm run desktop:build`) builds are verified independently.

## Backend Tests (Laravel + PostgreSQL)

Ensure PostgreSQL is running and `shipflow_test` exists:

```powershell
cd backend
php vendor/bin/pint --test
php vendor/bin/phpunit --testdox
```

### Verified Backend Coverage (27 Tests, 279 Assertions)
- `tests/Feature/Api/V1/AuthApiTest.php`: Registration, login, rate limiting (`429`), `auth/me`, logout token revocation, and unauthenticated rejection (`401`).
- `tests/Feature/Api/V1/SettingsApiTest.php`: Preference persistence and cross-user policy enforcement.
- `tests/Feature/Api/V1/SenderApiTest.php`: Sender CRUD, exclusive `is_default`, cross-user `403`, and deletion protection (`422`) when linked to shipments.
- `tests/Feature/Api/V1/RecipientApiTest.php`: Recipient CRUD, paginated search, cross-user `403`, and shipment-history deletion protection (`422`).
- `tests/Feature/Api/V1/CourierApiTest.php`: Courier + nested service CRUD, unique uppercase codes, `active_only` filtering, and cross-user `403`.
- `tests/Feature/Api/V1/ShipmentApiTest.php`: Draft creation/editing, issuance (`SF-YYYYMMDD-XXXXX`), immutable sender/recipient/courier snapshots after directory edits, allowed/disallowed status transitions, cancellation with permanent tracking-number reservation, search/filter/summary, and cross-user foreign-key injection blocking.
- `tests/Feature/Api/V1/TrackingConcurrencyTest.php`: Real multi-process parallel PostgreSQL lock test spawning 12 simultaneous PHP workers issuing 12 distinct drafts (`SF-YYYYMMDD-00001`..`00012`, zero duplicates) and 4 simultaneous workers racing on 1 draft (exactly 1 succeeds, 1 sequence consumed).
- `tests/Feature/Api/V1/LabelAndPrintApiTest.php`: Optical ZXing decoding of generated Code 128 barcode and safe internal QR code (zero PII), exact `100.0 x 150.0 mm` (1 page) and `210.0 x 297.0 mm` A4 (1 page single / 2-up batch) `/MediaBox` verification including 200-character address overflow stress test, and draft/cancelled/cross-user rejection.
- `tests/Feature/Api/V1/ReportApiTest.php`: Database-backed `/reports/summary`, `/reports/shipments`, formula-injection-guarded CSV export (`UTF-8 BOM` + `Recorded Shipping Cost (User-Entered)` header), A4 landscape PDF export (`297.0 x 210.0 mm` `/MediaBox`), and strict cross-user isolation.

## Frontend Tests & Independent Builds

```powershell
cd frontend
npm run test -- --run
npm run lint
npm run build
```

### Verified Frontend Coverage (7 Vitest Tests)
- Protected route redirection to `/login` for unauthenticated visitors.
- Login form client-side Zod validation errors.
- Authenticated Overview shell with live `/shipments/summary` and `/reports/summary` queries, sidebar collapse (`aria-expanded`), theme toggle (`.dark` class), and sign-out token clearing.
- Shipments list, detail page snapshot rendering, and cancellation reason validation.
- Label preview rendering `INTERNAL SHIPFLOW LABEL` notice, barcode/QR images with explicit dimensions, and honest `Print dialog requested` log status.
- Reports page rendering `Shipment Reports` heading, question-titled daily and courier panels, explicit user-entered shipping cost disclaimer, and CSV/PDF export buttons.
- Automated UI copy check confirming zero em dashes (`\u2014`) across `frontend/src/`.

## Physical Printer Calibration & Verification (`100 x 150 mm` & `A4`)

Web browsers and desktop WebViews cannot guarantee physical paper output silently. Always print labels from the downloaded PDF or the browser print dialog using these exact settings:

### Thermal Label Printer (`100 x 150 mm` / `4 x 6 in`)
1. Download the `100 x 150 mm` PDF from `/shipments/:id/label` or batch export from `/shipments`.
2. In your OS print dialog or PDF viewer, select paper size **`100 x 150 mm`** (or `4 x 6 in`).
3. Set Scale to **`100%` / `Actual Size`** (never "Fit to page" or "Shrink to printable area").
4. Set Margins to **`None`** (the PDF already embeds a `3 mm` safe margin inside `@page`).
5. Disable browser headers and footers.
6. Test-scan the printed Code 128 barcode with a 1D/2D handheld scanner and verify it decodes the exact `SF-YYYYMMDD-XXXXX` internal tracking number.

### Standard Office Printer (`A4` 1-up or 2-up Batch)
1. Select `A4` in Label Preview or Batch Export.
2. In your print dialog, choose **`A4` (`210 x 297 mm`)**, **`100%` / `Actual Size`**, portrait orientation, and disable headers/footers.
3. Cut cleanly along the outer card border when printing 2-up A4 sheets so the barcode quiet zone remains intact.
