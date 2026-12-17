use serde::Serialize;

#[derive(Serialize)]
struct DesktopRuntimeInfo {
    runtime: &'static str,
    app_name: &'static str,
    version: &'static str,
    os: &'static str,
    arch: &'static str,
}

#[tauri::command]
fn desktop_runtime_info() -> DesktopRuntimeInfo {
    DesktopRuntimeInfo {
        runtime: "tauri-desktop",
        app_name: "SHIPFLOW",
        version: env!("CARGO_PKG_VERSION"),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![desktop_runtime_info])
        .run(tauri::generate_context!())
        .expect("error while running SHIPFLOW desktop application");
}
