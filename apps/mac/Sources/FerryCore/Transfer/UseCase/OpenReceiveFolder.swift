public struct OpenReceiveFolder {
  private let revealer: FileRevealer
  private let settings: SettingsStore

  public init(revealer: FileRevealer, settings: SettingsStore) {
    self.revealer = revealer
    self.settings = settings
  }

  public func execute() {
    revealer.open(settings.load().receiveDirectory)
  }
}
