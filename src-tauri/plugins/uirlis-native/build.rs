const COMMANDS: &[&str] = &[
    "nfc_available",
    "nfc_read",
    "nfc_write",
    "ble_available",
    "ble_scan",
    "notify",
];

fn main() {
    tauri_plugin::Builder::new(COMMANDS)
        .ios_path("ios")
        .build();
}
