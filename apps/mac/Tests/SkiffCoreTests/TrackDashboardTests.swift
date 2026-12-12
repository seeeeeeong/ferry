import SkiffCore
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

  func testNotifiesReceivedTextAndImages() {
    let tracker = tracker()

    tracker.serverEmitted(.textReceived(length: 12))
    tracker.serverEmitted(.imageCopied(name: "Pasted image.png"))

    XCTAssertEqual(notifier.textLengths, [12])
    XCTAssertEqual(notifier.images, ["Pasted image.png"])
  }

  func testNotifiesWhenAPhoneSavesAnOfferedFile() {
    let tracker = tracker()
    let phone = Device(
      id: "d1", name: "Galaxy", kind: .androidPhone, state: .online, lastSeenAt: Date())
    let file = TimedFile(name: "Quote.pdf", size: 3, elapsedMs: 1)

    tracker.serverEmitted(.devicesChanged([phone]))
    tracker.serverEmitted(.downloadFinished(FinishedDownload(id: "a1", file: file, deviceId: "d1")))
    tracker.serverEmitted(.downloadFinished(FinishedDownload(id: "a2", file: file)))

    XCTAssertEqual(notifier.saved, ["Galaxy saved Quote.pdf", "Your phone saved Quote.pdf"])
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
