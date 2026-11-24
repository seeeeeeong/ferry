@MainActor
public protocol ServerControl: AnyObject {
  func send(_ command: ServerCommand)
  func restart()
}
