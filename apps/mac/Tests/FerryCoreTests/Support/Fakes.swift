import FerryCore
import Foundation

struct TestFailure: LocalizedError {
  let errorDescription: String?
}

final class FakeClock: Clock {
  var date = Date(timeIntervalSince1970: 1_000)

  func now() -> Date {
    date
  }
}

final class FakeSettingsStore: SettingsStore {
  var settings = Settings(
    receiveDirectory: URL(fileURLWithPath: "/Users/me/Downloads"), inviteTtl: .standard)
  private(set) var saveCount = 0

  func load() -> Settings {
    settings
  }

  func save(_ settings: Settings) {
    self.settings = settings
    saveCount += 1
  }
}

@MainActor
final class FakeScheduler: Scheduler {
  private(set) var delays: [TimeInterval] = []
  private var pending: [@MainActor () -> Void] = []

  func schedule(after delay: TimeInterval, _ work: @escaping @MainActor () -> Void) {
    delays.append(delay)
    pending.append(work)
  }

  func runPending() {
    let work = pending
    pending = []
    work.forEach { $0() }
  }
}

@MainActor
final class FakeServerRunner: ServerRunner {
  var startError: Error?
  private(set) var isRunning = false
  private(set) var started: [Settings] = []
  private(set) var sent: [ServerCommand] = []
  private(set) var stopCount = 0
  private weak var handler: ServerRunnerHandler?

  func start(_ settings: Settings, handler: ServerRunnerHandler) throws {
    if let startError {
      throw startError
    }
    started.append(settings)
    isRunning = true
    self.handler = handler
  }

  func send(_ command: ServerCommand) {
    sent.append(command)
  }

  func stop() {
    stopCount += 1
  }

  func emit(_ event: ServerEvent) {
    handler?.serverEmitted(event)
  }

  func exit(status: Int32) {
    isRunning = false
    handler?.serverExited(status: status)
  }
}

@MainActor
final class RecordingObserver: ServerObserver {
  private(set) var statuses: [ServerStatus] = []
  private(set) var events: [ServerEvent] = []

  func serverStatusChanged(_ status: ServerStatus) {
    statuses.append(status)
  }

  func serverEmitted(_ event: ServerEvent) {
    events.append(event)
  }
}

@MainActor
final class FakeServerControl: ServerControl {
  private(set) var sent: [ServerCommand] = []
  private(set) var restartCount = 0

  func send(_ command: ServerCommand) {
    sent.append(command)
  }

  func restart() {
    restartCount += 1
  }
}

final class FakeNotifier: TransferNotifier {
  private(set) var received: [ReceivedFile] = []
  private(set) var textLengths: [Int] = []
  private(set) var images: [String] = []
  private(set) var saved: [String] = []

  func notifyReceived(_ file: ReceivedFile) {
    received.append(file)
  }

  func notifyText(length: Int) {
    textLengths.append(length)
  }

  func notifyImage(name: String) {
    images.append(name)
  }

  func notifySaved(file: String, by device: String) {
    saved.append("\(device) saved \(file)")
  }
}

final class FakeRevealer: FileRevealer {
  private(set) var revealed: [URL] = []
  private(set) var opened: [URL] = []

  func reveal(_ file: URL) {
    revealed.append(file)
  }

  func open(_ folder: URL) {
    opened.append(folder)
  }
}

final class FakeLoginItem: LoginItemSwitch {
  var isEnabled = false
  var refuses = false

  func setEnabled(_ enabled: Bool) throws {
    if refuses {
      throw TestFailure(errorDescription: "Not allowed")
    }
    isEnabled = enabled
  }
}

@MainActor
final class RecordingPresenter: DashboardPresenter {
  private(set) var presented: [Dashboard] = []

  func present(_ dashboard: Dashboard) {
    presented.append(dashboard)
  }
}
