# SHIPFLOW Architecture

## Product Boundary

SHIPFLOW is an independent shipping-label and parcel-administration application. It generates internal shipment records, internal tracking numbers (`SF-YYYYMMDD-XXXXX`), Code 128 barcodes, QR codes, and printable labels. It does not issue official Shopee, Tokopedia, JNE, J&T, or other courier waybills, and internal tracking numbers cannot be tracked on official courier portals. Shipping cost totals reflect user-entered values stored in SHIPFLOW and are never live courier quotations.

## High-Level Topology

SHIPFLOW uses a **modular monolith** architecture (no microservices) split into two primary directories inside one repository:

- `backend/`: Laravel REST API under `/api/v1`, backed by PostgreSQL 17 and authenticated with Laravel Sanctum Bearer tokens.
- `frontend/`: React + TypeScript + Vite single-page application using Tailwind CSS v4, React Router, TanStack Query, React Hook Form, and Zod.
- `frontend/src-tauri/`: Thin Tauri v2 native desktop shell wrapping the exact same `frontend/dist` build output. Zero business logic, API schemas, or UI screens are duplicated between Web and Desktop.

## Backend Layering

Every backend feature follows strict separation of concerns:

1. **Routes (`routes/api.php`)**: Versioned under `/api/v1`, grouped by public vs `auth:sanctum` middleware and custom rate limiters (`throttle:auth`).
2. **Form Requests (`app/Http/Requests/Api/V1/...`)**: Input normalization and validation rules.
3. **Thin Controllers (`app/Http/Controllers/Api/V1/...`)**: Coordinate HTTP request/response only; zero domain queries or business rules.
4. **Services (`app/Services/...`)**: Domain rules, database transactions (`DB::transaction`), ownership checks, PDF/barcode/QR rendering, report aggregation, and CSV/PDF export generation.
5. **Models & Policies (`app/Models`, `app/Policies`)**: Explicit `$fillable` mass-assignment protection, Eloquent relationships, and per-resource authorization policies.
6. **API Resources (`app/Http/Resources/Api/V1/...`)**: Deterministic JSON serialization without leaking internal columns such as password hashes.

## Authentication & CORS Strategy

SHIPFLOW uses **Laravel Sanctum Personal Access Tokens (`Authorization: Bearer <token>`)** rather than browser-only cookie sessions:

- Works identically across Web SPA (`http://localhost:5173`, `http://127.0.0.1:5173`), automated API tests, and Tauri Desktop WebViews (`tauri://localhost`, `http://tauri.localhost`, `https://tauri.localhost`).
- Passwords are hashed using Laravel's native password hashing (`hashed` model cast).
- Authentication endpoints (`/api/v1/auth/register` and `/api/v1/auth/login`) enforce rate limiting (`throttle:auth`, 5 requests/minute per email+IP).
- Logout revokes only the active token (`currentAccessToken()->delete()`), immediately invalidating subsequent requests with that token.
- The API base URL defaults to `VITE_API_BASE_URL` (`http://127.0.0.1:8000/api/v1`) and can be overridden at runtime from `/settings` (stored in `localStorage`) for LAN or self-hosted desktop deployments.

## Module Status

- **Phase 1 (Complete)**: Authentication, User Settings, Health Check, Protected Routing, Shared UI Components, Dashboard Shell.
- **Phase 2 (Complete)**: Sender Profiles, Recipient Address Book, Courier/Service Configuration, Shipment CRUD, Immutable Snapshots, Status Transitions, Concurrency-Safe Tracking Issuance (`SF-YYYYMMDD-XXXXX`).
- **Phase 3 (Complete)**: Code 128 Barcode (Picqer + GD quiet zone), Safe Internal QR Code (Endroid), Original `100 x 150 mm` and `A4` PDF Labels (DomPDF), Preview, Browser Print Dialog Handoff, Print History.
- **Phase 4 (Deferred)**: CSV/XLSX Bulk Import, Row-Level Validation, Duplicate Detection, Combined PDF Output (placeholder at `/imports`).
- **Phase 5 (Complete)**: Database-Backed Dashboard Analytics, Filterable Operational Reports, Formula-Safe CSV Export, A4 Landscape PDF Report Export.
- **Phase 6 / Desktop (Complete)**: Tauri v2 Desktop Packaging around `frontend/` (`shipflow_desktop.exe` and NSIS installer).
