import Foundation

public struct RevealReceived {
  private let revealer: FileRevealer

  public init(revealer: FileRevealer) {
    self.revealer = revealer
  }

  public func execute(_ file: ReceivedFile) {
    revealer.reveal(file.location)
  }

  public func execute(named name: String, in folder: URL) {
    guard !name.contains("/"), !name.hasPrefix(".") else {
      return
    }
    revealer.reveal(folder.appendingPathComponent(name))
  }
}
