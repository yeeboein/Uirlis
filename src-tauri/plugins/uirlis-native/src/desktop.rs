use serde::de::DeserializeOwned;
use serde_json::{json, Value};
use tauri::{plugin::PluginApi, AppHandle, Runtime};

use crate::models::{NotifyRequest, ScanRequest, WriteRequest};
use crate::Result;

pub fn init<R: Runtime, C: DeserializeOwned>(
    app: &AppHandle<R>,
    _api: PluginApi<R, C>,
) -> crate::Result<UirlisNative<R>> {
    Ok(UirlisNative(app.clone()))
}

/// On desktop there is no CoreNFC / CoreBluetooth; report unavailable rather than failing.
pub struct UirlisNative<R: Runtime>(AppHandle<R>);

impl<R: Runtime> UirlisNative<R> {
    pub fn nfc_available(&self) -> Result<Value> {
        Ok(json!({ "available": false, "reason": "NFC is only available on iPhone" }))
    }

    pub fn nfc_read(&self) -> Result<Value> {
        Ok(json!({ "available": false, "reason": "NFC is only available on iPhone" }))
    }

    pub fn nfc_write(&self, _payload: WriteRequest) -> Result<Value> {
        Ok(json!({ "available": false, "reason": "NFC is only available on iPhone" }))
    }

    pub fn ble_available(&self) -> Result<Value> {
        Ok(json!({ "available": false, "reason": "Bluetooth scanning is only available on iPhone" }))
    }

    pub fn ble_scan(&self, _payload: ScanRequest) -> Result<Value> {
        Ok(json!({ "available": false, "devices": [] }))
    }

    pub fn notify(&self, _payload: NotifyRequest) -> Result<Value> {
        Ok(json!({ "available": false, "reason": "Notifications are only available on iPhone" }))
    }

    pub fn qr_scan(&self) -> Result<Value> {
        Ok(json!({ "available": false, "reason": "The camera scanner is only available on iPhone" }))
    }
}
