import LocaldropCore
import XCTest

@MainActor
final class SuperviseServerTests: XCTestCase {
  private var runner = FakeServerRunner()
  private var store = FakeSettingsStore()
  private var scheduler = FakeScheduler()
  private var observer = RecordingObserver()
  private var server: SuperviseServer?

  override func setUp() async throws {
    runner = FakeServerRunner()
    store = FakeSettingsStore()
    scheduler = FakeScheduler()
    observer = RecordingObserver()
    let server = SuperviseServer(
      SuperviseServer.Dependencies(
        runner: runner, settings: store, scheduler: scheduler, clock: FakeClock()))
    server.observer = observer
    self.server = server
  }

  private func supervisor() throws -> SuperviseServer {
    try XCTUnwrap(server)
  }

  func testStartsWithTheStoredSettings() throws {
    try supervisor().start()

    XCTAssertEqual(runner.started, [store.settings])
    XCTAssertEqual(observer.statuses, [.starting])
  }

  func testReportsAStartFailureAsStopped() throws {
    runner.startError = TestFailure(errorDescription: "No node")

    try supervisor().start()

    XCTAssertEqual(observer.statuses, [.starting, .stopped(reason: "No node")])
  }

  func testRestartsAfterAnUnexpectedExit() throws {
    try supervisor().start()

    runner.exit(status: 1)
    XCTAssertEqual(
      observer.statuses.last, .stopped(reason: "The server stopped unexpectedly (exit 1)."))
    XCTAssertEqual(scheduler.delays, [SuperviseServer.restartDelay])

    scheduler.runPending()
    XCTAssertEqual(runner.started.count, 2)
  }

  func testGivesUpAfterTooManyExits() throws {
    try supervisor().start()

    for _ in 0..<4 {
      runner.exit(status: 1)
      scheduler.runPending()
    }

    XCTAssertEqual(scheduler.delays.count, 3)
    XCTAssertEqual(runner.started.count, 4)
  }

  func testDoesNotRestartAfterStop() throws {
    try supervisor().start()

    try supervisor().stop()
    runner.exit(status: 0)

    XCTAssertEqual(runner.stopCount, 1)
    XCTAssertTrue(scheduler.delays.isEmpty)
    XCTAssertEqual(observer.statuses, [.starting])
  }

  func testRestartWaitsForTheExitThenStarts() throws {
    try supervisor().start()

    try supervisor().restart()
    XCTAssertEqual(runner.stopCount, 1)
    XCTAssertEqual(runner.started.count, 1)

    runner.exit(status: 0)
    XCTAssertEqual(runner.started.count, 2)
    XCTAssertTrue(scheduler.delays.isEmpty)
  }

  func testRestartStartsRightAwayWhenNotRunning() throws {
    try supervisor().restart()

    XCTAssertEqual(runner.stopCount, 0)
    XCTAssertEqual(runner.started.count, 1)
  }

  func testForwardsEventsAndCommands() throws {
    try supervisor().start()

    runner.emit(.textReceived(length: 3))
    try supervisor().send(.withdraw(id: "a"))

    XCTAssertEqual(observer.events, [.textReceived(length: 3)])
    XCTAssertEqual(runner.sent, [.withdraw(id: "a")])
  }
}
