public struct SentFile: Equatable, Identifiable {
  public let item: OutboxItem
  public let lastDownloadMs: Double?

  public var id: String { item.id }
  public var name: String { item.name }
  public var size: Int { item.size }

  public init(item: OutboxItem, lastDownloadMs: Double? = nil) {
    self.item = item
    self.lastDownloadMs = lastDownloadMs
  }

  public func downloaded(in elapsedMs: Double) -> SentFile {
    SentFile(item: item, lastDownloadMs: elapsedMs)
  }
}
