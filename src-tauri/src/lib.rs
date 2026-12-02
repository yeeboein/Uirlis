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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![app_info, http_request, port_scan, lan_scan, wake_on_lan, banner_grab, rcon, tcp_send, udp_send])
        .run(tauri::generate_context!())
        .expect("error while running Uirlis");
}
