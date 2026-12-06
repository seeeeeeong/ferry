import FerryCore
import XCTest

final class DashboardTests: XCTestCase {
  private let now = Samples.now

  func testRunsOnReadyAndForgetsTheInviteWhenStopped() {
    var dashboard = Dashboard()

    dashboard.apply(.ready(port: 5317, receiveDirectory: Samples.downloads), at: now)
    dashboard.apply(.invite(Samples.invite), at: now)
    XCTAssertEqual(dashboard.status, .running(port: 5317, receiveDirectory: Samples.downloads))

    dashboard.update(.stopped(reason: "crashed"))
    XCTAssertEqual(dashboard.status, .stopped(reason: "crashed"))
    XCTAssertEqual(dashboard.invite, .pending)
  }

  func testKeepsTheLatestDevicesUntilTheServerStops() {
    var dashboard = Dashboard()
    let phone = Device(id: "d1", name: "iPhone", kind: .iphone, state: .online, lastSeenAt: now)

    dashboard.apply(.devicesChanged([phone]), at: now)
    XCTAssertEqual(dashboard.devices, [phone])

    dashboard.update(.stopped(reason: "crashed"))
    XCTAssertEqual(dashboard.devices, [])
  }

  func testKnowsTheOnlyOnlineDevice() {
    var dashboard = Dashboard()
    let phone = Device(id: "d1", name: "iPhone", kind: .iphone, state: .online, lastSeenAt: now)
    let pad = Device(id: "d2", name: "iPad", kind: .ipad, state: .offline, lastSeenAt: now)

    dashboard.apply(.devicesChanged([phone, pad]), at: now)
    XCTAssertEqual(dashboard.soleOnlineDevice, phone)

    dashboard.apply(
      .devicesChanged([
        phone, Device(id: "d3", name: "Pad", kind: .ipad, state: .online, lastSeenAt: now),
      ]), at: now)
    XCTAssertNil(dashboard.soleOnlineDevice)
  }

  func testKeepsTheHostLinkWhileRunning() {
    var dashboard = Dashboard()
    let link = URL(string: "http://127.0.0.1/host.html#t=x")

    dashboard.apply(.ready(port: 80, receiveDirectory: Samples.downloads, hostUrl: link), at: now)
    XCTAssertEqual(dashboard.hostUrl, link)

    dashboard.update(.stopped(reason: "crashed"))
    XCTAssertNil(dashboard.hostUrl)
  }

  func testTracksUploadsUntilTheyEndOrTheServerStops() {
    var dashboard = Dashboard()
    let started = IncomingUpload(id: "u1", name: "a.mov", receivedBytes: 0, totalBytes: 10)
    let halfway = IncomingUpload(id: "u1", name: "a.mov", receivedBytes: 5, totalBytes: 10)
    let other = IncomingUpload(id: "u2", name: "b.mov", receivedBytes: 1, totalBytes: 4)

    dashboard.apply(.uploadProgress(started), at: now)
    dashboard.apply(.uploadProgress(other), at: now)
    dashboard.apply(.uploadProgress(halfway), at: now)
    XCTAssertEqual(dashboard.transfers.receiving, [halfway, other])
    XCTAssertEqual(halfway.fraction, 0.5)

    dashboard.apply(.uploadEnded(id: "u1"), at: now)
    XCTAssertEqual(dashboard.transfers.receiving, [other])

    dashboard.update(.stopped(reason: "crashed"))
    XCTAssertEqual(dashboard.transfers.receiving, [])
  }

  func testSwitchesBetweenInviteAndUnavailable() {
    var dashboard = Dashboard()

    dashboard.apply(.inviteUnavailable(reason: "No network"), at: now)
    XCTAssertEqual(dashboard.invite, .unavailable(reason: "No network"))

    dashboard.apply(.invite(Samples.invite), at: now)
    XCTAssertEqual(dashboard.invite, .ready(Samples.invite))
  }

  func testShowsNewestOfferFirstAndKeepsDownloadSpeed() {
    var dashboard = Dashboard()
    let download = FinishedDownload(
      id: "a", file: TimedFile(name: "a.mov", size: 10, elapsedMs: 4))

    dashboard.apply(.outboxChanged([Samples.outbox("a")]), at: now)
    dashboard.apply(.downloadFinished(download), at: now)
    dashboard.apply(.outboxChanged([Samples.outbox("a"), Samples.outbox("b")]), at: now)

    XCTAssertEqual(dashboard.transfers.sent.map(\.id), ["b", "a"])
    XCTAssertEqual(dashboard.transfers.sent.last?.lastDownloadMs, 4)
    XCTAssertNil(dashboard.transfers.sent.first?.lastDownloadMs)
  }

  func testKeepsOnlyRecentReceivedFiles() {
    var dashboard = Dashboard()
    dashboard.apply(.ready(port: 1, receiveDirectory: Samples.downloads), at: now)

    dashboard.apply(.filesReceived((0..<25).map { Samples.file("\($0).jpg") }), at: now)
    let arrivals = dashboard.apply(.filesReceived([Samples.file("new.jpg")]), at: now)

    XCTAssertEqual(dashboard.transfers.received.count, TransferLog.receivedLimit)
    XCTAssertEqual(dashboard.transfers.received.first?.name, "new.jpg")
    XCTAssertEqual(arrivals.map(\.name), ["new.jpg"])
  }

  func testIsReadyOnlyWhileAnInviteIsShown() {
    var dashboard = Dashboard()
    XCTAssertEqual(dashboard.readiness, .preparing)

    dashboard.apply(.ready(port: 1, receiveDirectory: Samples.downloads), at: now)
    XCTAssertEqual(dashboard.readiness, .preparing)

    dashboard.apply(.invite(Samples.invite), at: now)
    XCTAssertEqual(dashboard.readiness, .ready)

    dashboard.apply(.inviteUnavailable(reason: "No network"), at: now)
    XCTAssertEqual(dashboard.readiness, .unavailable)

    dashboard.update(.stopped(reason: "Quit"))
    XCTAssertEqual(dashboard.readiness, .unavailable)
  }

  func testHasEntriesOnceAnyTransferIsListed() {
    var dashboard = Dashboard()
    dashboard.apply(.ready(port: 1, receiveDirectory: Samples.downloads), at: now)
    XCTAssertFalse(dashboard.transfers.hasEntries)

    dashboard.apply(.filesReceived([Samples.file("a.jpg")]), at: now)

    XCTAssertTrue(dashboard.transfers.hasEntries)
  }

  func testRemembersTheLastErrorUntilReady() {
    var dashboard = Dashboard()

    dashboard.apply(.error(message: "Not a file"), at: now)
    XCTAssertEqual(dashboard.lastError, "Not a file")

    dashboard.apply(.ready(port: 1, receiveDirectory: Samples.downloads), at: now)
    XCTAssertNil(dashboard.lastError)
  }
}
