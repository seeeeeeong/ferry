@MainActor
public protocol ServerObserver: AnyObject {
  func serverStatusChanged(_ status: ServerStatus)
  func serverEmitted(_ event: ServerEvent)
}
