// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "KomzCore",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
    ],
    products: [
        .library(
            name: "KomzCore",
            targets: ["KomzCore"]
        ),
    ],
    dependencies: [
        .package(url: "https://github.com/tsolomko/SWCompression.git", from: "4.9.1"),
    ],
    targets: [
        .target(
            name: "KomzCore",
            dependencies: [
                .product(name: "SWCompression", package: "SWCompression"),
            ],
            path: "Sources/KomzCore"
        ),
        .testTarget(
            name: "KomzCoreTests",
            dependencies: ["KomzCore"],
            path: "Tests/KomzCoreTests"
        ),
    ]
)
