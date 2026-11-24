import Foundation

public struct OutboxItem: Equatable, Identifiable {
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
