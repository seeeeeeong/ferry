public struct IncomingUpload: Equatable, Identifiable {
  public let id: String
  public let name: String
  public let receivedBytes: Int
  public let totalBytes: Int

  public init(id: String, name: String, receivedBytes: Int, totalBytes: Int) {
    self.id = id
    self.name = name
    self.receivedBytes = receivedBytes
    self.totalBytes = totalBytes
  }

  public var fraction: Double {
    totalBytes > 0 ? min(1, Double(receivedBytes) / Double(totalBytes)) : 0
  }
}
