public enum ServerCommand: Equatable {
  case offer(path: String, target: String? = nil)
  case withdraw(id: String)
  case approve(id: String)
  case decline(id: String)
  case forget(id: String)
  case rename(id: String, name: String)
  case reveal(name: String)
}
