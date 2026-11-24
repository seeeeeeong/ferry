public struct RevealReceived {
  private let revealer: FileRevealer

  public init(revealer: FileRevealer) {
    self.revealer = revealer
  }

  public func execute(_ file: ReceivedFile) {
    revealer.reveal(file.location)
  }
}
