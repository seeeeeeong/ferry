public enum InviteStatus: Equatable {
  case pending
  case ready(Invite)
  case unavailable(reason: String)
}
