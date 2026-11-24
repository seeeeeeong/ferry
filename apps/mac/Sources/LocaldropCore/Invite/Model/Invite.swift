import Foundation

public struct Invite: Equatable {
  public let url: String
  public let address: String
  public let interfaceName: String
  public let expiresAt: Date

  public init(url: String, address: String, interfaceName: String, expiresAt: Date) {
    self.url = url
    self.address = address
    self.interfaceName = interfaceName
    self.expiresAt = expiresAt
  }
}
