# SHIPFLOW Desktop Packaging Guide (Tauri v2)

SHIPFLOW packages its existing React + TypeScript + Vite web application (`frontend/`) into a native Windows desktop application using **Tauri v2** (`frontend/src-tauri/`).

## Shared Frontend Architecture

- **Single UI Codebase:** Both Web and Desktop render the exact same React application from `frontend/src/`. There is no forked desktop frontend and no duplicated business logic.
- **API & Auth Parity:** Desktop communicates with the Laravel `/api/v1` backend using Laravel Sanctum Bearer tokens (`Authorization: Bearer <token>`). Laravel CORS (`backend/config/cors.php`) explicitly allows `tauri://localhost`, `http://tauri.localhost`, and `https://tauri.localhost`.
- **Runtime Detection & Configurable API Endpoint:** `frontend/src/lib/runtime.ts` detects whether the app is running in a `Web Browser` or `Tauri Desktop App`. Operators can inspect the active runtime and override the API base URL (for example, pointing desktop workstations at a shared LAN Laravel server) from `/settings`.
- **Native Rust Command:** `frontend/src-tauri/src/lib.rs` exposes `desktop_runtime_info` for native version/OS/architecture metadata while keeping all domain logic in Laravel.

## Verified Windows Toolchain

The Windows desktop build is verified using the lightweight GNU toolchain (no multi-gigabyte Visual Studio MSVC workload required):

- **Rustup:** `1.29.3` with `stable-x86_64-pc-windows-gnu` (`rustc 1.100.1`)
- **MinGW-w64:** WinLibs POSIX UCRT (`BrechtSanders.WinLibs.POSIX.UCRT` 16.2.0)
- **Tauri v2:** `@tauri-apps/cli` and `@tauri-apps/api` (`^2.5.0`)
- **WebView2:** Built into Windows 10/11

### Windows Path-With-Spaces Note (MinGW GCC 16.2 & `windres`)

When WinGet installs WinLibs under a Windows user profile path containing a space (such as `C:\Users\Pro Laptop\AppData\Local\...`):

1. **GCC `*endfile` Spec Override:** WinLibs GCC 16.2 expands `%:if-exists(default-manifest.o%s)` unquoted, splitting the path on the space during linking. `frontend/src-tauri/mingw-endfile.specs` (referenced by `frontend/src-tauri/.cargo/config.toml`) overrides `*endfile` without `default-manifest.o` because Tauri embeds its own Windows manifest via `embed-resource`.
2. **Space-Free `windres` Staging:** GNU `windres.exe` constructs `<own_dir>\gcc -E` unquoted if `gcc.exe` sits beside it in a space-containing directory. Copying `windres.exe`, `x86_64-w64-mingw32-windres.exe`, `libintl-8.dll`, `zlib1.dll`, `libzstd.dll`, and `libwinpthread-1.dll` into `frontend/src-tauri/target/mingw-bin/` (gitignored) and prepending that directory to `PATH` before `mingw64\bin` lets `windres` invoke bare `gcc -E` cleanly via `PATH`.

## Development & Build Commands

### Run Desktop in Development Mode
Start Laravel (`http://127.0.0.1:8000`) first, then from `frontend/`:

```powershell
npm run desktop:dev
```

### Build Native Windows Desktop Executable & NSIS Installer
From `frontend/` (with Cargo and MinGW on `PATH`, plus `frontend/src-tauri/target/mingw-bin` prepended if your Windows username contains spaces):

```powershell
npm run desktop:build
```

Verified build artifacts (gitignored under `frontend/src-tauri/target/`):
- **Standalone Executable:** `frontend/src-tauri/target/release/shipflow_desktop.exe` (`3,407,360` bytes / `3.25 MiB`)
- **NSIS Windows Installer:** `frontend/src-tauri/target/release/bundle/nsis/SHIPFLOW_0.1.0_x64-setup.exe` (`1,376,461` bytes / `1.31 MiB`)

### Verify Web Build Independently
The Web production build stays completely independent of Rust/Tauri:

```powershell
cd frontend
npm run test -- --run
npm run lint
npm run build
```

## Optional Local Silent Print Bridge Evaluation

By default, SHIPFLOW intentionally uses honest PDF downloads and the OS/browser print dialog (`print_dialog_requested`) rather than claiming silent printing succeeded.

For high-volume warehouse packing stations that later require one-click silent thermal printing (ZPL/TSPL/RAW PDF spooling without the OS print dialog), Tauri v2 provides a clean extension path without changing the Laravel API or Web UI:

- **Approach A (Recommended for Desktop-Only Stations): Tauri Rust Print Command.** Add a scoped Rust command in `frontend/src-tauri/src/lib.rs` (for example, `print_label_pdf_to_printer(printer_name, pdf_bytes)`) using the Windows Print Spooler API (`OpenPrinterW` / `StartDocPrinterW` / `WritePrinter`) or a bundled `SumatraPDF` CLI spooler, gated by a Tauri capability and explicit user printer selection in `/settings`.
- **Approach B (For Mixed Web + Desktop Stations): Localhost Print Agent.** Run a small local helper service on `127.0.0.1` paired with a per-workstation token that accepts PDF/RAW jobs from either Web or Desktop and reports actual OS spooler acceptance back to `/api/v1/print-logs`.
- **Trade-offs:** Silent printing requires per-printer driver testing, paper-size lock verification (`100 x 150 mm`), and explicit error surfacing when a printer is offline or out of labels. Keep `print_logs.result` strictly truthful (distinguish `spooled_to_os_queue` from physical paper output).
