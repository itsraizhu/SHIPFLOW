# SHIPFLOW Implementation Plan

## Roadmap Status

| Phase | Scope | Status |
|---|---|---|
| Step 0 & Phase 1 | Foundation: repository, docs, Laravel API, React TS, PostgreSQL, Sanctum auth, routing, shared UI, dashboard shell | Verified (Complete) |
| Phase 2 | Core records & shipment engine: senders, recipients, couriers, shipment CRUD, immutable snapshots, lifecycle, concurrent tracking issuance (`SF-YYYYMMDD-XXXXX`) | Verified (Complete) |
| Phase 3 | Label & printing engine: Picqer barcode, Endroid QR, `100 x 150 mm` & `A4` DomPDF templates, preview, browser print dialog handoff, batch PDF, print logs | Verified (Complete) |
| Phase 4 | Bulk automation: CSV/XLSX template, validation preview, duplicate detection, transactional issuance, combined PDF | Deferred (Placeholder at `/imports`) |
| Phase 5 | Analytics dashboard & reporting: real database-backed analytics, filters, formula-safe CSV export, A4 landscape PDF export | Verified (Complete) |
| Phase 6 / Desktop | Desktop packaging: Tauri v2 wrapper around `frontend/` (`shipflow_desktop.exe`, NSIS installer), runtime detection, configurable API endpoint, optional print bridge evaluation | Verified (Complete) |

## Repository Structure

```text
SHIPFLOW/
  backend/              # Laravel REST API (/api/v1, Sanctum, PostgreSQL, DomPDF, Picqer, Endroid)
  frontend/             # React + TypeScript + Vite + Tailwind CSS v4 (shared Web & Desktop UI)
    src-tauri/          # Thin Tauri v2 Rust desktop shell wrapping frontend/dist
  docker/postgres/      # PostgreSQL init scripts
  docs/                 # Architecture, DB, API, plan, testing/print guide, and desktop guide
  DESIGN.md             # Visual identity, contrast tokens, and UI decisions
  docker-compose.yml    # Containerized PostgreSQL 17 setup
  .env.example          # Root environment reference
  README.md             # Setup and operational guide
```

## Key Technical Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Duplicate internal tracking numbers under concurrency | PostgreSQL row-locked daily counter table (`daily_tracking_sequences`) + database `UNIQUE` constraint on `shipments.tracking_number` |
| Label dimension distortion on thermal printers | Exact millimeter PDF page sizing (`100 x 150 mm` / `283.46 x 425.20 pt`), programmatic PDF MediaBox test, 100% scale print guide |
| Editing saved sender/recipient mutating old labels | Immutable JSONB snapshots stored on issued shipments |
| Confusion between internal IDs and official courier waybills | Prominent `INTERNAL SHIPFLOW LABEL` notices in UI and printed labels; original SHIPFLOW branding |
| CSV spreadsheet formula injection | Leading `=`, `+`, `-`, `@`, tab, or CR characters are prefixed with `'` on export |
| Misreading user-entered shipping cost as live courier quote | Explicit disclaimer in API (`cost_notice`), dashboard, reports UI, CSV header, and PDF report |
| Cross-user data leakage | User-scoped queries + Laravel Policies verified by automated cross-user tests across every module |
