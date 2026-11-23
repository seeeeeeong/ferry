import LocaldropCore
import XCTest

final class RestartPolicyTests: XCTestCase {
  func testAllowsAFewRestartsInAWindow() {
    var policy = RestartPolicy(maxRestarts: 2, window: 60)
    let start = Date(timeIntervalSince1970: 0)

    XCTAssertTrue(policy.shouldRestart(afterExitAt: start))
    XCTAssertTrue(policy.shouldRestart(afterExitAt: start.addingTimeInterval(1)))
    XCTAssertFalse(policy.shouldRestart(afterExitAt: start.addingTimeInterval(2)))
  }

  func testForgetsExitsOutsideTheWindow() {
    var policy = RestartPolicy(maxRestarts: 1, window: 60)
    let start = Date(timeIntervalSince1970: 0)

    XCTAssertTrue(policy.shouldRestart(afterExitAt: start))
    XCTAssertTrue(policy.shouldRestart(afterExitAt: start.addingTimeInterval(61)))
  }
}
