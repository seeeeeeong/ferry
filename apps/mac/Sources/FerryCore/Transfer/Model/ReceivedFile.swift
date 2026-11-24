import Foundation

public struct ReceivedFile: Equatable, Identifiable {
  public let file: TimedFile
  public let location: URL
  public let receivedAt: Date

  public var id: String { "\(receivedAt.timeIntervalSince1970)-\(location.path)" }
  public var name: String { file.name }
  public var size: Int { file.size }

  public init(file: TimedFile, location: URL, receivedAt: Date) {
    self.file = file
    self.location = location
    self.receivedAt = receivedAt
  }
}
