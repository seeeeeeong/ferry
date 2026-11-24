@MainActor
public protocol ServerRunnerHandler: AnyObject {
  func serverEmitted(_ event: ServerEvent)
  func serverExited(status: Int32)
}

@MainActor
public protocol ServerRunner: AnyObject {
  var isRunning: Bool { get }
  func start(_ settings: Settings, handler: ServerRunnerHandler) throws
  func send(_ command: ServerCommand)
  func stop()
}
