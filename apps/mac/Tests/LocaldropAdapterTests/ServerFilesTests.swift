import Foundation
import LocaldropAdapter
import XCTest

final class ServerFilesTests: XCTestCase {
  func testPrefersTheEnvironment() {
    let files = ServerFiles.locate(
      bundle: Bundle(for: Self.self),
      environment: [
        "LOCALDROP_NODE": "/opt/node", "LOCALDROP_SERVER_SCRIPT": "/srv/server.mjs",
        "LOCALDROP_WEB_ROOT": "/srv/web",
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
