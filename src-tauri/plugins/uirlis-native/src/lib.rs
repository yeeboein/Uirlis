use tauri::{
    plugin::{Builder, TauriPlugin},
    Manager, Runtime,
};

pub use error::{Error, Result};

mod commands;
mod error;
mod models;

#[cfg(desktop)]
mod desktop;
#[cfg(mobile)]
mod mobile;

#[cfg(desktop)]
use desktop::UirlisNative;
#[cfg(mobile)]
use mobile::UirlisNative;

/// Access to the uirlis-native APIs.
pub trait UirlisNativeExt<R: Runtime> {
    fn uirlis_native(&self) -> &UirlisNative<R>;
}

impl<R: Runtime, T: Manager<R>> UirlisNativeExt<R> for T {
    fn uirlis_native(&self) -> &UirlisNative<R> {
        self.state::<UirlisNative<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("uirlis-native")
        .invoke_handler(tauri::generate_handler![
            commands::nfc_available,
            commands::nfc_read,
            commands::nfc_write,
            commands::ble_available,
            commands::ble_scan,
            commands::notify,
            commands::qr_scan,
        ])
        .setup(|app, api| {
            #[cfg(mobile)]
            let handle = mobile::init(app, api)?;
            #[cfg(desktop)]
            let handle = desktop::init(app, api)?;
            app.manage(handle);
            Ok(())
        })
        .build()
}
