import LocaldropCore
import ServiceManagement

public struct ServiceLoginItemSwitch: LoginItemSwitch {
  public init() {}

  public var isEnabled: Bool {
    SMAppService.mainApp.status == .enabled
  }

  public func setEnabled(_ enabled: Bool) throws {
    if enabled {
      try SMAppService.mainApp.register()
    } else {
      try SMAppService.mainApp.unregister()
    }
  }
}
