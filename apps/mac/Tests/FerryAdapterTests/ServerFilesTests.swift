import FerryAdapter
import Foundation
import XCTest

final class ServerFilesTests: XCTestCase {
  func testPrefersTheEnvironment() {
    let files = ServerFiles.locate(
      bundle: Bundle(for: Self.self),
      environment: [
        "FERRY_NODE": "/opt/node", "FERRY_SERVER_SCRIPT": "/srv/server.mjs",
        "FERRY_WEB_ROOT": "/srv/web",
      ])

    XCTAssertEqual(
      files,
      ServerFiles(
        node: URL(fileURLWithPath: "/opt/node"), script: URL(fileURLWithPath: "/srv/server.mjs"),
        webRoot: URL(fileURLWithPath: "/srv/web")))
  }

  func testFindsNothingWithoutABundledServer() {
    XCTAssertNil(ServerFiles.locate(bundle: Bundle(for: Self.self), environment: [:]))
  }
}
