import Foundation
import LocaldropCore

enum Samples {
  static let now = Date(timeIntervalSince1970: 1_000)
  static let downloads = URL(fileURLWithPath: "/Users/me/Downloads")

  static let invite = Invite(
    url: "http://10.0.0.2:5317/join?t=x", address: "10.0.0.2", interfaceName: "en0",
    expiresAt: now)

  static func outbox(_ id: String) -> OutboxItem {
    OutboxItem(id: id, name: "\(id).mov", size: 10, offeredAt: now)
  }

  static func file(_ name: String) -> TimedFile {
    TimedFile(name: name, size: 1, elapsedMs: 1)
  }
}
