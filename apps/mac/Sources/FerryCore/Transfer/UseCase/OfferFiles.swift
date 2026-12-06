import Foundation

@MainActor
public struct OfferFiles {
  private let server: ServerControl

  public init(server: ServerControl) {
    self.server = server
  }

  public func execute(_ files: [URL], to target: String? = nil) {
    for file in files where file.isFileURL {
      server.send(.offer(path: file.path, target: target))
    }
  }
}
