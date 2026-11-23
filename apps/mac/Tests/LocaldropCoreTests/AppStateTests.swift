import LocaldropCore
import XCTest

final class AppStateTests: XCTestCase {
  private let now = Date(timeIntervalSince1970: 1_000)

  private func item(_ id: String) -> OutboxItem {
    OutboxItem(id: id, name: "\(id).mov", size: 10, offeredAt: now)
  }

  func testRunsOnReadyAndStopsOnExit() {
    var state = AppState()

    state.apply(.ready(port: 5317, receiveDirectory: "/d"), at: now)
    XCTAssertEqual(state.server, .running(port: 5317, receiveDirectory: "/d"))

    state.serverStopped(reason: "crashed")
    XCTAssertEqual(state.server, .stopped(reason: "crashed"))
    XCTAssertNil(state.invite)
  }

  func testSwitchesBetweenInviteAndUnavailable() {
    var state = AppState()
    let invite = Invite(
      url: "http://x", address: "10.0.0.2", interfaceName: "en0", alternatives: [],
      expiresAt: now)

    state.apply(.inviteUnavailable(reason: "No network"), at: now)
    XCTAssertEqual(state.unavailableReason, "No network")

    state.apply(.invite(invite), at: now)
    XCTAssertEqual(state.invite, invite)
    XCTAssertNil(state.unavailableReason)
  }

  func testShowsNewestOfferFirstAndKeepsDownloadSpeed() {
    var state = AppState()

    state.apply(.outboxChanged([item("a")]), at: now)
    state.apply(
      .downloadFinished(FinishedDownload(id: "a", name: "a.mov", size: 10, elapsedMs: 4)),
      at: now)
    state.apply(.outboxChanged([item("a"), item("b")]), at: now)

    XCTAssertEqual(state.sent.map(\.id), ["b", "a"])
    XCTAssertEqual(state.sent.last?.lastDownloadMs, 4)
    XCTAssertNil(state.sent.first?.lastDownloadMs)
  }

  func testKeepsOnlyRecentReceivedFiles() {
    var state = AppState()
    let files = (0..<25).map { TimedFile(name: "\($0).jpg", size: 1, elapsedMs: 1) }

    state.apply(.filesReceived(files), at: now)
    state.apply(.filesReceived([TimedFile(name: "new.jpg", size: 1, elapsedMs: 1)]), at: now)

    XCTAssertEqual(state.received.count, AppState.receivedLimit)
    XCTAssertEqual(state.received.first?.name, "new.jpg")
  }

  func testRemembersTheLastErrorUntilReady() {
    var state = AppState()

    state.apply(.error(message: "Not a file"), at: now)
    XCTAssertEqual(state.lastError, "Not a file")

    state.apply(.ready(port: 1, receiveDirectory: "/d"), at: now)
    XCTAssertNil(state.lastError)
  }
}
