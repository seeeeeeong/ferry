// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "Skiff",
  platforms: [.macOS(.v13)],
  targets: [
    .target(name: "SkiffCore", path: "Sources/SkiffCore"),
    .target(
      name: "SkiffAdapter",
      dependencies: ["SkiffCore"],
      path: "Sources/SkiffAdapter"
    ),
    .target(
      name: "SkiffUI",
      dependencies: ["SkiffCore"],
      path: "Sources/SkiffUI"
    ),
    .executableTarget(
      name: "Skiff",
      dependencies: ["SkiffCore", "SkiffAdapter", "SkiffUI"],
      path: "Sources/Skiff"
    ),
    .testTarget(
      name: "SkiffCoreTests",
      dependencies: ["SkiffCore"],
      path: "Tests/SkiffCoreTests"
    ),
    .testTarget(
      name: "SkiffAdapterTests",
      dependencies: ["SkiffAdapter", "SkiffCore"],
      path: "Tests/SkiffAdapterTests"
    ),
  ]
)
