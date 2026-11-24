import LocaldropCore
import XCTest

@MainActor
final class TrackDashboardTests: XCTestCase {
  private let notifier = FakeNotifier()
  private let presenter = RecordingPresenter()

  private func tracker() -> TrackDashboard {
    let tracker = TrackDashboard(notifier: notifier, clock: FakeClock())
    tracker.presenter = presenter
    return tracker
  }

  func testNotifiesEachReceivedFileWithItsLocation() {
    let tracker = tracker()

    tracker.serverEmitted(.ready(port: 1, receiveDirectory: Samples.downloads))
    tracker.serverEmitted(.filesReceived([Samples.file("a.jpg"), Samples.file("b.jpg")]))

    XCTAssertEqual(
      notifier.received.map(\.location.path),
      ["/Users/me/Downloads/a.jpg", "/Users/me/Downloads/b.jpg"])
  }

  func testNotifiesReceivedText() {
    tracker().serverEmitted(.textReceived(length: 12))

    XCTAssertEqual(notifier.textLengths, [12])
  }

  func testPresentsEveryChange() {
    let tracker = tracker()

    tracker.serverEmitted(.invite(Samples.invite))
    tracker.serverStatusChanged(.stopped(reason: "crashed"))

    XCTAssertEqual(presenter.presented.count, 2)
    XCTAssertEqual(presenter.presented.first?.invite, .ready(Samples.invite))
    XCTAssertEqual(presenter.presented.last?.invite, .pending)
    XCTAssertEqual(tracker.dashboard.status, .stopped(reason: "crashed"))
  }
}
