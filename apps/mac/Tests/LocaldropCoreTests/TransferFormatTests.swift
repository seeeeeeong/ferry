import LocaldropCore
import XCTest

final class TransferFormatTests: XCTestCase {
  func testMatchesTheContractFormatting() {
    XCTAssertEqual(TransferFormat.bytes(0), "0 B")
    XCTAssertEqual(TransferFormat.bytes(999), "999 B")
    XCTAssertEqual(TransferFormat.bytes(1_500), "1.5 KB")
    XCTAssertEqual(TransferFormat.bytes(52_400_000), "52.4 MB")
    XCTAssertEqual(TransferFormat.bytes(123_456_789_000), "123 GB")
  }

  func testFormatsRates() {
    XCTAssertEqual(TransferFormat.rate(bytes: 100_000_000, elapsedMs: 2_000), "50.0 MB/s")
    XCTAssertEqual(TransferFormat.rate(bytes: 10, elapsedMs: 0), "-")
  }

  func testSummarizesAFile() {
    XCTAssertEqual(
      TransferFormat.summary(of: TimedFile(name: "a.mov", size: 2_000_000, elapsedMs: 1_000)),
      "2.0 MB · 2.0 MB/s")
  }

  func testBadges() {
    XCTAssertEqual(TransferFormat.badge(for: "trip.mov"), "MOV")
    XCTAssertEqual(TransferFormat.badge(for: "IMG_4021.heic"), "HEIC")
    XCTAssertEqual(TransferFormat.badge(for: "notes.markdown"), "MARK")
    XCTAssertEqual(TransferFormat.badge(for: "README"), "FILE")
    XCTAssertEqual(TransferFormat.badge(for: ".env"), "FILE")
    XCTAssertEqual(TransferFormat.badge(for: "trailing."), "FILE")
  }

  func testAges() {
    let now = Date(timeIntervalSince1970: 10_000)

    XCTAssertEqual(TransferFormat.age(of: now.addingTimeInterval(-30), now: now), "just now")
    XCTAssertEqual(TransferFormat.age(of: now.addingTimeInterval(-300), now: now), "5 min. ago")
  }
}
