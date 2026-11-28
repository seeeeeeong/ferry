public enum Readiness: Equatable {
  case preparing
  case ready
  case unavailable
}

extension Dashboard {
  public var readiness: Readiness {
    switch (invite, status) {
    case (.ready, _): .ready
    case (.unavailable, _), (_, .stopped): .unavailable
    default: .preparing
    }
  }
}
