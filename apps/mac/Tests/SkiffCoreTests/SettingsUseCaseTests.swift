import SkiffCore
import XCTest

@MainActor
final class SettingsUseCaseTests: XCTestCase {
  private let store = FakeSettingsStore()
  private let server = FakeServerControl()
  private let loginItem = FakeLoginItem()

  func testChangingTheReceiveFolderSavesAndRestarts() {
    let folder = URL(fileURLWithPath: "/Volumes/Drop")

    ChangeReceiveFolder(store: store, server: server).execute(folder)

    XCTAssertEqual(store.settings.receiveDirectory, folder)
    XCTAssertEqual(server.restartCount, 1)
  }

  func testKeepingTheSameFolderDoesNothing() {
    ChangeReceiveFolder(store: store, server: server).execute(store.settings.receiveDirectory)

    XCTAssertEqual(store.saveCount, 0)
    XCTAssertEqual(server.restartCount, 0)
  }

  func testChangingTheInviteTtlSavesAndRestarts() {
    ChangeInviteTtl(store: store, server: server).execute(InviteTtl(minutes: 30))

    XCTAssertEqual(store.settings.inviteTtl.minutes, 30)
    XCTAssertEqual(server.restartCount, 1)
  }

  func testTogglingMeasurementsSavesAndRestartsOnlyOnChange() {
    let toggle = ToggleMeasurements(store: store, server: server)

    toggle.execute(true)
    toggle.execute(true)

    XCTAssertTrue(store.settings.recordsMeasurements)
    XCTAssertEqual(server.restartCount, 1)
  }

  func testLoginItemReportsTheRealState() {
    let toggle = ToggleLaunchAtLogin(loginItem: loginItem)

    XCTAssertTrue(toggle.execute(true))

    loginItem.refuses = true
    XCTAssertTrue(toggle.execute(false))
  }

  func testLoadsSettingsWithTheLoginItemState() {
    loginItem.isEnabled = true

    let overview = LoadSettings(store: store, loginItem: loginItem).execute()

    XCTAssertEqual(overview, SettingsOverview(settings: store.settings, launchAtLogin: true))
  }
}
