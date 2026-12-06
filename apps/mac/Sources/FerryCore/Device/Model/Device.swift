import Foundation

public enum DeviceKind: String, Equatable {
  case iphone
  case ipad
  case androidPhone = "android-phone"
  case androidTablet = "android-tablet"
  case other
}

public enum DeviceState: Equatable {
  case online
  case offline
  case pending(code: String)
}

public struct Device: Equatable, Identifiable {
  public let id: String
  public let name: String
  public let kind: DeviceKind
  public let state: DeviceState
  public let lastSeenAt: Date

  public init(id: String, name: String, kind: DeviceKind, state: DeviceState, lastSeenAt: Date) {
    self.id = id
    self.name = name
    self.kind = kind
    self.state = state
    self.lastSeenAt = lastSeenAt
  }

  public var isOnline: Bool { state == .online }
}
