// Uirlis core. The UI lives in ../src (web view); native helpers live here in Rust.
mod net;

#[tauri::command]
fn app_info() -> serde_json::Value {
    serde_json::json!({ "name": "Uirlis", "version": env!("CARGO_PKG_VERSION") })
}

#[tauri::command]
async fn http_request(method: String, url: String, headers: Vec<(String, String)>, body: Option<String>, timeout_ms: u64) -> Result<net::HttpResp, String> {
    tauri::async_runtime::spawn_blocking(move || net::http_request(&method, &url, headers, body, timeout_ms))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn port_scan(host: String, ports: Vec<u16>, timeout_ms: u64) -> Result<Vec<u16>, String> {
    tauri::async_runtime::spawn_blocking(move || net::port_scan(&host, ports, timeout_ms)).await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn lan_scan(prefix: String, ports: Vec<u16>, timeout_ms: u64) -> Result<Vec<(String, Vec<u16>)>, String> {
    tauri::async_runtime::spawn_blocking(move || net::lan_scan(&prefix, ports, timeout_ms)).await.map_err(|e| e.to_string())
}

#[tauri::command]
fn local_ip() -> Option<String> {
    net::local_ip()
}

#[tauri::command]
async fn wake_on_lan(mac: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || net::wake_on_lan(&mac)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn banner_grab(host: String, port: u16, timeout_ms: u64) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || net::banner_grab(&host, port, timeout_ms)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn rcon(host: String, port: u16, password: String, command: String, timeout_ms: u64) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || net::rcon(&host, port, &password, &command, timeout_ms)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn tcp_send(host: String, port: u16, data: Vec<u8>, wait_ms: u64) -> Result<Vec<u8>, String> {
    tauri::async_runtime::spawn_blocking(move || net::tcp_send(&host, port, data, wait_ms)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn udp_send(host: String, port: u16, data: Vec<u8>, wait_ms: u64) -> Result<Vec<u8>, String> {
    tauri::async_runtime::spawn_blocking(move || net::udp_send(&host, port, data, wait_ms)).await.map_err(|e| e.to_string())?
}

/// The "Uirlis-ptUSB" folder inside the app's Documents directory. File Sharing exposes Documents
/// over USB (Finder on macOS, the Apple Devices app on Windows), so files dropped here appear on the PC.
fn usb_dir(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    use tauri::Manager;
    let docs = app.path().document_dir().map_err(|e| e.to_string())?;
    let dir = docs.join("Uirlis-ptUSB");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

#[tauri::command]
fn usb_save(app: tauri::AppHandle, name: String, data: Vec<u8>) -> Result<String, String> {
    let safe: String = name.chars().filter(|c| !matches!(c, '/' | '\\' | '\0')).collect();
    let safe = if safe.trim().is_empty() { "file".into() } else { safe };
    let path = usb_dir(&app)?.join(&safe);
    std::fs::write(&path, &data).map_err(|e| e.to_string())?;
    Ok(format!("Saved {} bytes to Uirlis-ptUSB/{}", data.len(), safe))
}

#[tauri::command]
fn usb_list(app: tauri::AppHandle) -> Result<Vec<(String, u64)>, String> {
    let dir = usb_dir(&app)?;
    let mut out = Vec::new();
    for e in std::fs::read_dir(&dir).map_err(|e| e.to_string())?.flatten() {
        if let Ok(m) = e.metadata() {
            if m.is_file() {
                out.push((e.file_name().to_string_lossy().to_string(), m.len()));
            }
        }
    }
    out.sort();
    Ok(out)
}

#[tauri::command]
fn usb_read(app: tauri::AppHandle, name: String) -> Result<Vec<u8>, String> {
    let safe: String = name.chars().filter(|c| !matches!(c, '/' | '\\' | '\0')).collect();
    std::fs::read(usb_dir(&app)?.join(safe)).map_err(|e| e.to_string())
}

#[tauri::command]
fn usb_delete(app: tauri::AppHandle, name: String) -> Result<(), String> {
    let safe: String = name.chars().filter(|c| !matches!(c, '/' | '\\' | '\0')).collect();
    std::fs::remove_file(usb_dir(&app)?.join(safe)).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_uirlis_native::init())
        .invoke_handler(tauri::generate_handler![app_info, http_request, port_scan, lan_scan, local_ip, wake_on_lan, banner_grab, rcon, tcp_send, udp_send, usb_save, usb_list, usb_read, usb_delete])
        .run(tauri::generate_context!())
        .expect("error while running Uirlis");
}
