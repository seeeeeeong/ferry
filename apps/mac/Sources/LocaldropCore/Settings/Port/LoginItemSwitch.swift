public protocol LoginItemSwitch {
  var isEnabled: Bool { get }
  func setEnabled(_ enabled: Bool) throws
}
