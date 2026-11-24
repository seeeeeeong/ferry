public struct FinishedDownload: Equatable {
  public let id: String
  public let file: TimedFile

  public init(id: String, file: TimedFile) {
    self.id = id
    self.file = file
  }
}
