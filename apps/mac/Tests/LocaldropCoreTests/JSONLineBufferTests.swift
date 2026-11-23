import LocaldropCore
import XCTest

final class JSONLineBufferTests: XCTestCase {
  func testSplitsLinesAcrossChunks() {
    var buffer = JSONLineBuffer()

    let first = buffer.append(Data("{\"a\":1}\n{\"b\"".utf8))
    let second = buffer.append(Data(":2}\n\n".utf8))

    XCTAssertEqual(first.map { String(decoding: $0, as: UTF8.self) }, ["{\"a\":1}"])
    XCTAssertEqual(second.map { String(decoding: $0, as: UTF8.self) }, ["{\"b\":2}"])
  }

  func testKeepsAnUnfinishedLine() {
    var buffer = JSONLineBuffer()

    XCTAssertEqual(buffer.append(Data("{\"a\"".utf8)), [])
  }
}
