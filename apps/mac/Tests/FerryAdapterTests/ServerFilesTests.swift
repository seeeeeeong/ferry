import FerryAdapter
import Foundation
import XCTest

final class ServerFilesTests: XCTestCase {
  func testPrefersTheEnvironment() {
    let files = ServerFiles.locate(
      bundle: Bundle(for: Self.self),
      environment: ["FERRY_SERVER": "/srv/ferry-server", "FERRY_WEB_ROOT": "/srv/web"])

    XCTAssertEqual(
      files,
      ServerFiles(
        executable: URL(fileURLWithPath: "/srv/ferry-server"),
        webRoot: URL(fileURLWithPath: "/srv/web")))
  }

  func testFindsNothingWithoutABundledServer() {
    XCTAssertNil(ServerFiles.locate(bundle: Bundle(for: Self.self), environment: [:]))
  }
}
