import Foundation

public struct OutboxItem: Equatable, Decodable, Identifiable {
  public let id: String
  public let name: String
  public let size: Int
  public let offeredAt: Date

  public init(id: String, name: String, size: Int, offeredAt: Date) {
    self.id = id
    self.name = name
    self.size = size
    self.offeredAt = offeredAt
  }
}

public struct TimedFile: Equatable, Decodable {
  public let name: String
  public let size: Int
  public let elapsedMs: Double

  public init(name: String, size: Int, elapsedMs: Double) {
    self.name = name
    self.size = size
    self.elapsedMs = elapsedMs
  }
}

public struct FinishedDownload: Equatable, Decodable {
  public let id: String
  public let name: String
  public let size: Int
  public let elapsedMs: Double

  public init(id: String, name: String, size: Int, elapsedMs: Double) {
    self.id = id
    self.name = name
    self.size = size
    self.elapsedMs = elapsedMs
  }
}

public struct Invite: Equatable, Decodable {
  public let url: String
  public let address: String
  public let interfaceName: String
  public let alternatives: [String]
  public let expiresAt: Date

  public init(
    url: String, address: String, interfaceName: String, alternatives: [String], expiresAt: Date
  ) {
    self.url = url
    self.address = address
    self.interfaceName = interfaceName
    self.alternatives = alternatives
    self.expiresAt = expiresAt
  }
}
