public struct ToggleLaunchAtLogin {
  private let loginItem: LoginItemSwitch

  public init(loginItem: LoginItemSwitch) {
    self.loginItem = loginItem
  }

  public func execute(_ enabled: Bool) -> Bool {
    try? loginItem.setEnabled(enabled)
    return loginItem.isEnabled
  }
}
