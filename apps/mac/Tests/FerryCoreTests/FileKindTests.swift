import FerryCore
import XCTest

final class FileKindTests: XCTestCase {
  func testRecognizesCommonExtensions() {
    XCTAssertEqual(FileKind(fileName: "Q4-report.pdf"), .pdf)
    XCTAssertEqual(FileKind(fileName: "assets.zip"), .archive)
    XCTAssertEqual(FileKind(fileName: "Trip-2026.MOV"), .video)
    XCTAssertEqual(FileKind(fileName: "IMG_2041.heic"), .image)
    XCTAssertEqual(FileKind(fileName: "voice.m4a"), .audio)
    XCTAssertEqual(FileKind(fileName: "notes.txt"), .text)
    XCTAssertEqual(FileKind(fileName: "deck.key"), .document)
  }

  func testFallsBackToOther() {
    XCTAssertEqual(FileKind(fileName: "README"), .other)
    XCTAssertEqual(FileKind(fileName: ".env"), .other)
    XCTAssertEqual(FileKind(fileName: "trailing."), .other)
    XCTAssertEqual(FileKind(fileName: "build.xyz"), .other)
  }

  func testUsesTheLastExtension() {
    XCTAssertEqual(FileKind(fileName: "report.pdf.zip"), .archive)
  }
}
