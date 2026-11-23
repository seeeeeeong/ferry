// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "Localdrop",
  platforms: [.macOS(.v13)],
  targets: [
    .target(name: "LocaldropCore", path: "Sources/LocaldropCore"),
    .executableTarget(
      name: "Localdrop",
      dependencies: ["LocaldropCore"],
      path: "Sources/Localdrop"
    ),
    .testTarget(
      name: "LocaldropCoreTests",
      dependencies: ["LocaldropCore"],
      path: "Tests/LocaldropCoreTests"
    ),
  ]
)
