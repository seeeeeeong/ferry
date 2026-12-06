public enum ServerCommand: Equatable {
  case offer(path: String, target: String? = nil)
  case withdraw(id: String)
  case forget(id: String)
  case rename(id: String, name: String)
}
