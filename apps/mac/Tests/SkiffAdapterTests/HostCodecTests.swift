import Foundation
import SkiffAdapter
import SkiffCore
import XCTest

final class HostCodecTests: XCTestCase {
  private func decode(_ json: String) throws -> ServerEvent {
    try HostCodec.decodeEvent(Data(json.utf8))
  }

  func testDecodesReady() throws {
    XCTAssertEqual(
      try decode(#"{"type":"ready","port":5317,"receiveDirectory":"/Users/me/Downloads"}"#),
      .ready(port: 5317, receiveDirectory: URL(fileURLWithPath: "/Users/me/Downloads")))
  }

  func testDecodesTheHostLinkInReady() throws {
    XCTAssertEqual(
      try decode(
        #"{"type":"ready","port":80,"receiveDirectory":"/tmp","hostUrl":"http://127.0.0.1/host.html#t=x"}"#
      ),
      .ready(
        port: 80, receiveDirectory: URL(fileURLWithPath: "/tmp"),
        hostUrl: URL(string: "http://127.0.0.1/host.html#t=x")))
  }

  func testDecodesInviteWithFractionalSeconds() throws {
    let event = try decode(
      #"{"type":"invite","url":"http://10.0.0.2:5317/join?t=x","address":"10.0.0.2","#
        + #""interfaceName":"en0","alternatives":[],"expiresAt":"2026-11-23T14:40:00.000Z"}"#)

    guard case .invite(let invite) = event else {
      return XCTFail("Expected an invite, got \(event)")
    }
    XCTAssertEqual(invite.interfaceName, "en0")
    XCTAssertEqual(invite.expiresAt.timeIntervalSince1970, 1_795_444_800)
  }

  func testDecodesTransfers() throws {
    XCTAssertEqual(
      try decode(#"{"type":"files-received","files":[{"name":"a.mov","size":5,"elapsedMs":12}]}"#),
      .filesReceived([TimedFile(name: "a.mov", size: 5, elapsedMs: 12)]))
    XCTAssertEqual(
      try decode(
        #"{"type":"download-finished","id":"1","name":"b.pdf","size":9,"elapsedMs":3.5}"#),
      .downloadFinished(
        FinishedDownload(id: "1", file: TimedFile(name: "b.pdf", size: 9, elapsedMs: 3.5))))
  }

  func testRejectsUnknownEvents() {
    XCTAssertThrowsError(try decode(#"{"type":"ping"}"#))
  }

  func testEncodesCommandsAsJSONLines() throws {
    let offer = try HostCodec.encodeCommand(.offer(path: "/tmp/a b.mov"))
    let withdraw = try HostCodec.encodeCommand(.withdraw(id: "x"))

    XCTAssertEqual(offer.last, UInt8(ascii: "\n"))
    XCTAssertEqual(
      try JSONSerialization.jsonObject(with: offer) as? [String: String],
      ["command": "offer", "path": "/tmp/a b.mov"])
    XCTAssertEqual(
      try JSONSerialization.jsonObject(with: withdraw) as? [String: String],
      ["command": "withdraw", "id": "x"])
  }
}
