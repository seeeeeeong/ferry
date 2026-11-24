// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "Ferry",
  platforms: [.macOS(.v13)],
  targets: [
    .target(name: "FerryCore", path: "Sources/FerryCore"),
    .target(
      name: "FerryAdapter",
      dependencies: ["FerryCore"],
      path: "Sources/FerryAdapter"
    ),
    .target(
      name: "FerryUI",
      dependencies: ["FerryCore"],
      path: "Sources/FerryUI"
    ),
    .executableTarget(
      name: "Ferry",
      dependencies: ["FerryCore", "FerryAdapter", "FerryUI"],
      path: "Sources/Ferry"
    ),
    .testTarget(
      name: "FerryCoreTests",
      dependencies: ["FerryCore"],
      path: "Tests/FerryCoreTests"
    ),
    .testTarget(
      name: "FerryAdapterTests",
      dependencies: ["FerryAdapter", "FerryCore"],
      path: "Tests/FerryAdapterTests"
    ),
  ]
)
