import Foundation

public enum DeviceKind: String, Equatable {
  case iphone
  case ipad
  case androidPhone = "android-phone"
  case androidTablet = "android-tablet"
  case other
}

public struct Device: Equatable, Identifiable {
  public let id: String
  public let name: String
  public let kind: DeviceKind
  public let isOnline: Bool
  public let lastSeenAt: Date

  public init(id: String, name: String, kind: DeviceKind, isOnline: Bool, lastSeenAt: Date) {
    self.id = id
    self.name = name
    self.kind = kind
    self.isOnline = isOnline
    self.lastSeenAt = lastSeenAt
  }
}
