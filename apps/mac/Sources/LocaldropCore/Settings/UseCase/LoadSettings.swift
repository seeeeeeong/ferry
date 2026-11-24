public struct LoadSettings {
  private let store: SettingsStore
  private let loginItem: LoginItemSwitch

  public init(store: SettingsStore, loginItem: LoginItemSwitch) {
    self.store = store
    self.loginItem = loginItem
  }

  public func execute() -> SettingsOverview {
    SettingsOverview(settings: store.load(), launchAtLogin: loginItem.isEnabled)
  }
}
