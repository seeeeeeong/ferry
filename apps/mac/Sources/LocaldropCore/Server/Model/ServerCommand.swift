public enum ServerCommand: Equatable {
  case offer(path: String)
  case withdraw(id: String)
}
