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
    if case .textReceived(let length) = event {
      notifier.notifyText(length: length)
    }
    presenter?.present(dashboard)
  }
}
