use serde_json::Value;
use tauri::{AppHandle, Runtime};

use crate::models::{NotifyRequest, ScanRequest, WriteRequest};
use crate::{Result, UirlisNativeExt};

#[tauri::command]
pub(crate) async fn nfc_available<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.uirlis_native().nfc_available()
}

#[tauri::command]
pub(crate) async fn nfc_read<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.uirlis_native().nfc_read()
}

#[tauri::command]
pub(crate) async fn nfc_write<R: Runtime>(app: AppHandle<R>, payload: WriteRequest) -> Result<Value> {
    app.uirlis_native().nfc_write(payload)
}

#[tauri::command]
pub(crate) async fn ble_available<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.uirlis_native().ble_available()
}

#[tauri::command]
pub(crate) async fn ble_scan<R: Runtime>(app: AppHandle<R>, payload: ScanRequest) -> Result<Value> {
    app.uirlis_native().ble_scan(payload)
}

#[tauri::command]
pub(crate) async fn notify<R: Runtime>(app: AppHandle<R>, payload: NotifyRequest) -> Result<Value> {
    app.uirlis_native().notify(payload)
}

#[tauri::command]
pub(crate) async fn qr_scan<R: Runtime>(app: AppHandle<R>) -> Result<Value> {
    app.uirlis_native().qr_scan()
}
