// Uirlis core. The UI lives in ../src (web view); logic lives here in Rust.
// Next steps: Tool trait + registry, SQLite store, search, local AI runtime.

#[tauri::command]
fn app_info() -> serde_json::Value {
    serde_json::json!({ "name": "Uirlis", "version": env!("CARGO_PKG_VERSION") })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_info])
        .run(tauri::generate_context!())
        .expect("error while running Uirlis");
}
