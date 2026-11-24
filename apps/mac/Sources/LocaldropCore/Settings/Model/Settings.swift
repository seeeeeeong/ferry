import Foundation

public struct Settings: Equatable {
  public var receiveDirectory: URL
  public var inviteTtl: InviteTtl

  public init(receiveDirectory: URL, inviteTtl: InviteTtl) {
    self.receiveDirectory = receiveDirectory
    self.inviteTtl = inviteTtl
  }
}
