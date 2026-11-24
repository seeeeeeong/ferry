import Foundation

@MainActor
public final class SuperviseServer: ServerControl, ServerRunnerHandler {
  public struct Dependencies {
    public let runner: ServerRunner
    public let settings: SettingsStore
    public let scheduler: Scheduler
    public let clock: Clock

    public init(
      runner: ServerRunner, settings: SettingsStore, scheduler: Scheduler, clock: Clock
    ) {
      self.runner = runner
      self.settings = settings
      self.scheduler = scheduler
      self.clock = clock
    }
  }

  private enum Intent {
    case idle
    case running
    case restarting
    case stopping
  }

  public static let restartDelay: TimeInterval = 1

  public weak var observer: ServerObserver?
  private let dependencies: Dependencies
  private var policy = RestartPolicy()
  private var intent = Intent.idle

  public init(_ dependencies: Dependencies) {
    self.dependencies = dependencies
  }

  public func start() {
    intent = .running
    observer?.serverStatusChanged(.starting)
    do {
      try dependencies.runner.start(dependencies.settings.load(), handler: self)
    } catch {
      intent = .idle
      observer?.serverStatusChanged(.stopped(reason: error.localizedDescription))
    }
  }

  public func stop() {
    intent = .stopping
    dependencies.runner.stop()
  }

  public func restart() {
    guard dependencies.runner.isRunning else {
      start()
      return
    }
    intent = .restarting
    dependencies.runner.stop()
  }

  public func send(_ command: ServerCommand) {
    dependencies.runner.send(command)
  }

  public func serverEmitted(_ event: ServerEvent) {
    observer?.serverEmitted(event)
  }

  public func serverExited(status: Int32) {
    switch intent {
    case .restarting:
      start()
    case .running:
      recover(fromExit: status)
    case .idle, .stopping:
      intent = .idle
    }
  }

  private func recover(fromExit status: Int32) {
    intent = .idle
    observer?.serverStatusChanged(
      .stopped(reason: "The server stopped unexpectedly (exit \(status))."))
    guard policy.shouldRestart(afterExitAt: dependencies.clock.now()) else {
      return
    }
    dependencies.scheduler.schedule(after: Self.restartDelay) { [weak self] in
      self?.start()
    }
  }
}
