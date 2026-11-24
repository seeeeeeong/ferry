import Foundation

@MainActor
public struct ChangeReceiveFolder {
  private let store: SettingsStore
  private let server: ServerControl

  public init(store: SettingsStore, server: ServerControl) {
    self.store = store
    self.server = server
  }

  public func execute(_ folder: URL) {
    var settings = store.load()
    guard settings.receiveDirectory != folder else {
      return
    }
    settings.receiveDirectory = folder
    store.save(settings)
    server.restart()
  }
}
