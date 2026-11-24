import FerryAdapter
import FerryCore
import Foundation
import XCTest

final class UserDefaultsSettingsStoreTests: XCTestCase {
  private let suiteName = "ferry.tests.\(UUID().uuidString)"
  private let fallback = URL(fileURLWithPath: "/Users/me/Downloads")

  override func tearDown() {
    UserDefaults().removePersistentDomain(forName: suiteName)
    super.tearDown()
  }

  private func store() throws -> UserDefaultsSettingsStore {
    UserDefaultsSettingsStore(
      defaults: try XCTUnwrap(UserDefaults(suiteName: suiteName)), fallbackDirectory: fallback)
  }

  func testStartsFromTheDefaults() throws {
    XCTAssertEqual(
      try store().load(), Settings(receiveDirectory: fallback, inviteTtl: .standard))
  }

  func testRemembersSavedSettings() throws {
    let saved = Settings(
      receiveDirectory: URL(fileURLWithPath: "/Volumes/Drop"), inviteTtl: InviteTtl(minutes: 30),
      recordsMeasurements: true)

    try store().save(saved)

    XCTAssertEqual(try store().load(), saved)
  }
}
