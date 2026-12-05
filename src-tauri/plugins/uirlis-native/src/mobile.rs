use serde::de::DeserializeOwned;
use serde_json::Value;
use tauri::{
    plugin::{PluginApi, PluginHandle},
    AppHandle, Runtime,
};

use crate::models::{NotifyRequest, ScanRequest, WriteRequest};
use crate::Result;

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_uirlis_native);

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<UirlisNative<R>> {
    #[cfg(target_os = "ios")]
    let handle = api.register_ios_plugin(init_plugin_uirlis_native)?;
    Ok(UirlisNative(handle))
}

/// Access to the native CoreNFC / CoreBluetooth plugin on iOS.
pub struct UirlisNative<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> UirlisNative<R> {
    pub fn nfc_available(&self) -> Result<Value> {
        self.0.run_mobile_plugin("nfcAvailable", ()).map_err(Into::into)
    }

    pub fn nfc_read(&self) -> Result<Value> {
        self.0.run_mobile_plugin("nfcRead", ()).map_err(Into::into)
    }

    pub fn nfc_write(&self, payload: WriteRequest) -> Result<Value> {
        self.0.run_mobile_plugin("nfcWrite", payload).map_err(Into::into)
    }

    pub fn ble_available(&self) -> Result<Value> {
        self.0.run_mobile_plugin("bleAvailable", ()).map_err(Into::into)
    }

    pub fn ble_scan(&self, payload: ScanRequest) -> Result<Value> {
        self.0.run_mobile_plugin("bleScan", payload).map_err(Into::into)
    }

    pub fn notify(&self, payload: NotifyRequest) -> Result<Value> {
        self.0.run_mobile_plugin("notify", payload).map_err(Into::into)
    }

    pub fn qr_scan(&self) -> Result<Value> {
        self.0.run_mobile_plugin("qrScan", ()).map_err(Into::into)
    }
}
