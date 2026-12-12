public struct FinishedDownload: Equatable {
  public let id: String
  public let file: TimedFile
  public let deviceId: String?

  public init(id: String, file: TimedFile, deviceId: String? = nil) {
    self.id = id
    self.file = file
    self.deviceId = deviceId
  }
}
