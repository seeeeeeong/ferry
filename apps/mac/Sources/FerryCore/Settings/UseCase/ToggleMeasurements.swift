@MainActor
public struct ToggleMeasurements {
  private let store: SettingsStore
  private let server: ServerControl

  public init(store: SettingsStore, server: ServerControl) {
    self.store = store
    self.server = server
  }

  public func execute(_ enabled: Bool) {
    var settings = store.load()
    guard settings.recordsMeasurements != enabled else {
      return
    }
    settings.recordsMeasurements = enabled
    store.save(settings)
    server.restart()
  }
}
