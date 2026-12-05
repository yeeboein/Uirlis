// swift-tools-version:5.3
import PackageDescription

let package = Package(
    name: "tauri-plugin-uirlis-native",
    platforms: [.iOS(.v13)],
    products: [
        .library(
            name: "tauri-plugin-uirlis-native",
            type: .static,
            targets: ["tauri-plugin-uirlis-native"]
        )
    ],
    dependencies: [
        .package(name: "Tauri", path: "../.tauri/tauri-api")
    ],
    targets: [
        .target(
            name: "tauri-plugin-uirlis-native",
            dependencies: [
                .byName(name: "Tauri")
            ],
            path: "Sources"
        )
    ]
)
