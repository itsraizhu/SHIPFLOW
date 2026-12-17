# SHIPFLOW

**SHIPFLOW** is an independent shipping-label and parcel-administration application for online sellers, small businesses, store administrators, and small warehouse operators.

> **Product Boundary:** SHIPFLOW creates internal shipment records, internal tracking numbers (`SF-YYYYMMDD-XXXXX`), Code 128 barcodes, QR codes, and printable labels. It does **not** issue official Shopee, Tokopedia, JNE, J&T, or other courier waybills, and shipping cost totals reflect user-entered records rather than live courier quotations.

## Current Status

- **Phase 1 (Foundation):** Verified and complete (Laravel REST API, React TypeScript frontend, PostgreSQL 17, Sanctum authentication, protected routing, shared UI components, user settings, and dashboard shell).
- **Phase 2 (Core Records & Shipment Engine):** Verified and complete (sender profiles, searchable recipient address book, configurable couriers and services, shipment CRUD, immutable JSONB snapshots, lifecycle transitions, audit events, and atomic concurrency-safe `SF-YYYYMMDD-XXXXX` tracking-number issuance).
- **Phase 3 (Label & Printing Engine):** Verified and complete (Code 128 barcode with quiet zone, safe internal QR code, original `100 x 150 mm` thermal and `A4` PDF templates via DomPDF, label preview, browser print dialog handoff, batch PDF export, and print history logs).
- **Phase 4 (Bulk Import):** Deferred (navigable placeholder at `/imports`; CSV/XLSX bulk import planned next).
- **Phase 5 (Analytics Dashboard, Reports & Exports):** Verified and complete (database-backed analytics overview, filterable shipment reports, daily and courier volume breakdowns, formula-safe CSV export with UTF-8 BOM, and A4 landscape PDF report export).
- **Tauri v2 Desktop App:** Verified and complete (native Windows desktop wrapper in `frontend/src-tauri/` sharing the exact same React + TypeScript frontend without duplicating business logic).

## Stack & Verified Versions

- **PHP:** 8.3.37 (extensions: `pdo_pgsql`, `pgsql`, `mbstring`, `openssl`, `fileinfo`, `zip`, `gd`, `curl`)
- **Composer:** 2.11.4
- **Backend:** Laravel Framework 13.46.0, Laravel Sanctum 4.5.0, DomPDF 3.1.6, Picqer Barcode Generator 3.4.0, Endroid QR Code 6.0.9, PHPUnit 12.5.48
- **Database:** PostgreSQL 17.12 (databases: `shipflow`, `shipflow_test`)
- **Frontend Runtime:** Node.js 26.13.0, npm 11.20.0
- **Frontend Libraries:** React 19.1, TypeScript 5.8.3, Vite 6.4.6, Tailwind CSS 4.1, React Router 7.5, TanStack Query 5.74, React Hook Form 7.55, Zod 3.24, Vitest 3.2.7
- **Desktop Packaging:** Tauri v2 (`@tauri-apps/cli`, `@tauri-apps/api`, Rust `1.100.1` `stable-x86_64-pc-windows-gnu`, WinLibs MinGW-w64)
- **Containerization:** Docker Compose (`postgres:17-alpine`)

## Quick Start

### 1. Database (PostgreSQL 17)

Either run local PostgreSQL 17 on `127.0.0.1:5432` with databases `shipflow` and `shipflow_test`, or start PostgreSQL via Docker:

```powershell
docker compose up -d postgres
```

### 2. Backend Setup (`backend/`)

```powershell
cd backend
copy .env.example .env
composer install
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8000
```

Seeded demo operator (only when running `--seed`):
- Email: `operator@shipflow.local`
- Password: `Password123!`

### 3. Web Frontend Setup (`frontend/`)

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

### 4. Desktop Build (Tauri v2)

See [Desktop Packaging Guide](docs/desktop.md) for prerequisites and Windows GNU toolchain notes:

```powershell
cd frontend
npm run desktop:dev
npm run desktop:build
```

### 5. Running Tests & Independent Builds

```powershell
# Backend tests (PostgreSQL shipflow_test)
cd backend
php vendor/bin/pint --test
php vendor/bin/phpunit --testdox

# Independent Web tests, lint, and production build
cd frontend
npm run test -- --run
npm run lint
npm run build

# Independent Desktop build (uses the same frontend/dist output)
npm run desktop:build
```

## Documentation

- [Architecture](docs/architecture.md)
- [Database Schema](docs/database.md)
- [API Reference](docs/api.md)
- [Implementation Plan](docs/implementation-plan.md)
- [Testing & Print Verification Guide](docs/testing.md)
- [Desktop Packaging Guide (Tauri v2)](docs/desktop.md)
- [Design Direction](DESIGN.md)
