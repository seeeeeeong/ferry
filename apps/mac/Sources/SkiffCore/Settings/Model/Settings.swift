import Foundation

public struct Settings: Equatable {
  public var receiveDirectory: URL
  public var inviteTtl: InviteTtl
  public var recordsMeasurements: Bool

  public init(receiveDirectory: URL, inviteTtl: InviteTtl, recordsMeasurements: Bool = false) {
    self.receiveDirectory = receiveDirectory
    self.inviteTtl = inviteTtl
    self.recordsMeasurements = recordsMeasurements
  }
}
