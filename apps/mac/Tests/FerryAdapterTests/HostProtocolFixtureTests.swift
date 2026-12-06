import FerryAdapter
import FerryCore
import Foundation
import XCTest

final class HostProtocolFixtureTests: XCTestCase {
  private let fixtures = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent()
    .appendingPathComponent("../../../../packages/contract/fixtures")
    .standardizedFileURL

  private func lines(of name: String) throws -> [Data] {
    let text = try String(contentsOf: fixtures.appendingPathComponent(name), encoding: .utf8)
    return text.split(separator: "\n").map { Data($0.utf8) }
  }

  private func object(_ line: Data) throws -> NSDictionary {
    try XCTUnwrap(JSONSerialization.jsonObject(with: line) as? NSDictionary)
  }

  func testDecodesEveryEventTheServerCanSend() throws {
    let events = try lines(of: "host-events.jsonl")

    XCTAssertFalse(events.isEmpty)
    for line in events {
      XCTAssertNoThrow(try HostCodec.decodeEvent(line), String(bytes: line, encoding: .utf8) ?? "")
    }
  }

  func testEncodesCommandsTheServerAccepts() throws {
    let commands: [ServerCommand] = [
      .offer(path: "/Users/me/Movies/a.mov", target: "d1"),
      .withdraw(id: "a1"),
      .approve(id: "d2"),
      .decline(id: "d2"),
      .forget(id: "d1"),
      .rename(id: "d1", name: "Lee's iPhone"),
      .reveal(name: "clip.mov"),
    ]

    let encoded = try commands.map { try object(HostCodec.encodeCommand($0)) }
    let expected = try lines(of: "host-commands.jsonl").map(object)

    XCTAssertEqual(encoded, expected)
  }
}
