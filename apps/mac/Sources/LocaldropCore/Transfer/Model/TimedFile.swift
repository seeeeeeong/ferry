public struct TimedFile: Equatable {
  public let name: String
  public let size: Int
  public let elapsedMs: Double

  public init(name: String, size: Int, elapsedMs: Double) {
    self.name = name
    self.size = size
    self.elapsedMs = elapsedMs
  }
}
