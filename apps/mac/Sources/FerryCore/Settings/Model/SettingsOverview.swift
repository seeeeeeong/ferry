public struct SettingsOverview: Equatable {
  public let settings: Settings
  public let launchAtLogin: Bool

  public init(settings: Settings, launchAtLogin: Bool) {
    self.settings = settings
    self.launchAtLogin = launchAtLogin
  }
}
