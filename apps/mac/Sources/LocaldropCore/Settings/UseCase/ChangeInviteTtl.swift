@MainActor
public struct ChangeInviteTtl {
  private let store: SettingsStore
  private let server: ServerControl

  public init(store: SettingsStore, server: ServerControl) {
    self.store = store
    self.server = server
  }

  public func execute(_ ttl: InviteTtl) {
    var settings = store.load()
    guard settings.inviteTtl != ttl else {
      return
    }
    settings.inviteTtl = ttl
    store.save(settings)
    server.restart()
  }
}
