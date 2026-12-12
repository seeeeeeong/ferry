import Foundation
import SkiffAdapter
import XCTest

final class ServerFilesTests: XCTestCase {
  func testPrefersTheEnvironment() {
    let files = ServerFiles.locate(
      bundle: Bundle(for: Self.self),
      environment: ["SKIFF_SERVER": "/srv/skiff-server", "SKIFF_WEB_ROOT": "/srv/web"])

    XCTAssertEqual(
      files,
      ServerFiles(
        executable: URL(fileURLWithPath: "/srv/skiff-server"),
        webRoot: URL(fileURLWithPath: "/srv/web")))
  }

  func testFindsNothingWithoutABundledServer() {
    XCTAssertNil(ServerFiles.locate(bundle: Bundle(for: Self.self), environment: [:]))
  }
}
