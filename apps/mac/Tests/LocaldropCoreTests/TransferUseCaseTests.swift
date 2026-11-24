import LocaldropCore
import XCTest

@MainActor
final class TransferUseCaseTests: XCTestCase {
  private let server = FakeServerControl()
  private let revealer = FakeRevealer()

  func testOffersOnlyLocalFiles() throws {
    let web = try XCTUnwrap(URL(string: "https://example.com/a.png"))

    OfferFiles(server: server).execute([URL(fileURLWithPath: "/tmp/a b.mov"), web])

    XCTAssertEqual(server.sent, [.offer(path: "/tmp/a b.mov")])
  }

  func testWithdrawsBySentFileId() {
    WithdrawOffer(server: server).execute(SentFile(item: Samples.outbox("x")))

    XCTAssertEqual(server.sent, [.withdraw(id: "x")])
  }

  func testRevealsWhereTheFileWasSaved() {
    let location = Samples.downloads.appendingPathComponent("a.jpg")
    let file = ReceivedFile(
      file: Samples.file("a.jpg"), location: location, receivedAt: Samples.now)

    RevealReceived(revealer: revealer).execute(file)

    XCTAssertEqual(revealer.revealed, [location])
  }

  func testOpensTheConfiguredReceiveFolder() {
    let store = FakeSettingsStore()
    store.settings.receiveDirectory = URL(fileURLWithPath: "/Volumes/Drop")

    OpenReceiveFolder(revealer: revealer, settings: store).execute()

    XCTAssertEqual(revealer.opened, [URL(fileURLWithPath: "/Volumes/Drop")])
  }
}
