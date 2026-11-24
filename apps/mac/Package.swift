// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "Localdrop",
  platforms: [.macOS(.v13)],
  targets: [
    .target(name: "LocaldropCore", path: "Sources/LocaldropCore"),
    .target(
      name: "LocaldropAdapter",
      dependencies: ["LocaldropCore"],
      path: "Sources/LocaldropAdapter"
    ),
    .target(
      name: "LocaldropUI",
      dependencies: ["LocaldropCore"],
      path: "Sources/LocaldropUI"
    ),
    .executableTarget(
      name: "Localdrop",
      dependencies: ["LocaldropCore", "LocaldropAdapter", "LocaldropUI"],
      path: "Sources/Localdrop"
    ),
    .testTarget(
      name: "LocaldropCoreTests",
      dependencies: ["LocaldropCore"],
      path: "Tests/LocaldropCoreTests"
    ),
    .testTarget(
      name: "LocaldropAdapterTests",
      dependencies: ["LocaldropAdapter", "LocaldropCore"],
      path: "Tests/LocaldropAdapterTests"
    ),
  ]
)
