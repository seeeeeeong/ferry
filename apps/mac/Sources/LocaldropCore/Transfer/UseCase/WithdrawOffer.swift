@MainActor
public struct WithdrawOffer {
  private let server: ServerControl

  public init(server: ServerControl) {
    self.server = server
  }

  public func execute(_ file: SentFile) {
    server.send(.withdraw(id: file.id))
  }
}
