public struct InviteTtl: Hashable {
  public static let standard = InviteTtl(minutes: 10)
  public static let choices = [5, 10, 30, 60].map(InviteTtl.init(minutes:))

  public let minutes: Int

  public init(minutes: Int) {
    self.minutes = minutes
  }
}
