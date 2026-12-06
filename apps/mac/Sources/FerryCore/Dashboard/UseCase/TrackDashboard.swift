@MainActor
public final class TrackDashboard: ServerObserver {
  public weak var presenter: DashboardPresenter?
  public private(set) var dashboard = Dashboard()
  private let notifier: TransferNotifier
  private let clock: Clock

  public init(notifier: TransferNotifier, clock: Clock) {
    self.notifier = notifier
    self.clock = clock
  }

  public func serverStatusChanged(_ status: ServerStatus) {
    dashboard.update(status)
    presenter?.present(dashboard)
  }

  public func serverEmitted(_ event: ServerEvent) {
    let arrivals = dashboard.apply(event, at: clock.now())
    arrivals.forEach(notifier.notifyReceived)
    switch event {
    case .textReceived(let length):
      notifier.notifyText(length: length)
    case .imageCopied(let name):
      notifier.notifyImage(name: name)
    case .downloadFinished(let download):
      notifier.notifySaved(file: download.file.name, by: deviceName(download.deviceId))
    default:
      break
    }
    presenter?.present(dashboard)
  }

  private func deviceName(_ id: String?) -> String {
    dashboard.devices.first { $0.id == id }?.name ?? "Your phone"
  }
}
