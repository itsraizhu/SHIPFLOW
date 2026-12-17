# SHIPFLOW Database Design

**Engine:** PostgreSQL 17.12 (development database: `shipflow`, automated test database: `shipflow_test`).

## Active Tables (Phases 1, 2, 3 & 5 Migrated)

### `users`, `personal_access_tokens` & `settings`
- `users`: `id`, `name`, `email` (unique), `email_verified_at`, `password` (hashed), `remember_token`, timestamps.
- `personal_access_tokens`: Laravel Sanctum SHA-256 hashed Bearer tokens.
- `settings`: `id`, `user_id` FK (`users.id` cascade), `key`, `value`, timestamps, `UNIQUE (user_id, key)`.

### `senders`
- `id`, `user_id` FK (`users.id` cascade), `name`, `phone`, `address`, `province`, `city`, `district`, `subdistrict` (nullable), `postal_code`, `is_default` (boolean), timestamps.
- Index: `(user_id, is_default)`.

### `recipients`
- `id`, `user_id` FK (`users.id` cascade), `name`, `phone`, `address`, `province`, `city`, `district`, `subdistrict` (nullable), `postal_code`, timestamps.
- Indexes: `(user_id, name)`, `(user_id, phone)`.

### `couriers` & `courier_services`
- `couriers`: `id`, `user_id` FK (`users.id` cascade), `name`, `code` (uppercase), `is_active`, timestamps, `UNIQUE (user_id, code)`.
- `courier_services`: `id`, `courier_id` FK (`couriers.id` cascade), `name`, `code` (uppercase), `is_active`, timestamps, `UNIQUE (courier_id, code)`.

### `daily_tracking_sequences`
- `sequence_date` (`date`, PK), `last_value` (`bigint`, default 0), `updated_at` (`timestamp`).
- Updated atomically inside shipment issuance transactions via PostgreSQL `INSERT ... ON CONFLICT (sequence_date) DO UPDATE SET last_value = last_value + 1 RETURNING last_value`. Never decremented on cancellation.

### `shipments`, `shipment_items` & `shipment_events`
- `shipments`:
  - Foreign keys: `user_id` (cascade), `sender_id` (nullable, restrictOnDelete), `recipient_id` (nullable, restrictOnDelete), `courier_id` (restrictOnDelete), `courier_service_id` (nullable, restrictOnDelete).
  - `tracking_number` (`varchar(32)`, nullable, **`UNIQUE`** in PostgreSQL).
  - Immutable JSONB snapshots: `sender_snapshot`, `recipient_snapshot`, `service_snapshot`.
  - Indexed relational search columns: `recipient_name`, `recipient_phone`.
  - Package & cost fields: `weight` (`decimal(10,3)`), `package_type`, `dimensions` (`jsonb`, nullable), `shipping_cost` (`decimal(12,2)`, nullable, user-entered record only), `notes`.
  - Lifecycle fields: `status`, `issued_at`, `cancelled_at`, `cancellation_reason`, timestamps.
- `shipment_items`: `id`, `shipment_id` FK (`shipments.id` cascade), `item_name`, `quantity`, timestamps.
- `shipment_events`: `id`, `shipment_id` FK (`shipments.id` cascade), `user_id` FK (`users.id` cascade), `from_status` (nullable), `to_status`, `description`, `created_at`.

### `print_logs`
- `id`, `shipment_id` FK (`shipments.id` cascade), `user_id` FK (`users.id` cascade), `copies` (`smallInteger`, default 1), `paper_size` (`100x150mm` or `A4`), `print_method` (`pdf_download`, `browser_print_dialog`, `bulk_pdf_download`, `bulk_browser_print`), `result` (`pdf_downloaded`, `print_dialog_requested`, `user_confirmed_printed`), `created_at`.
- Indexes: `(user_id, created_at)`, `(shipment_id, created_at)`.

## Reporting Queries (Phase 5)

Phase 5 analytics and exports query `shipments`, `couriers`, `shipment_events`, and `print_logs` directly with user-scoped `WHERE user_id = ?` filters (no synthetic placeholder metrics or cached fake deltas).
