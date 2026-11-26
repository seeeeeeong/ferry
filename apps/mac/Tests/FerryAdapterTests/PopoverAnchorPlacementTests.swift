import CoreGraphics
import FerryAdapter
import XCTest

final class PopoverAnchorPlacementTests: XCTestCase {
  private let screen = CGRect(x: 0, y: 0, width: 1920, height: 1243)

  func testKeepsAnIconThatIsOnScreen() {
    let icon = CGRect(x: 1500, y: 1219, width: 24, height: 24)

    XCTAssertEqual(PopoverAnchorPlacement.rect(icon: icon, screen: screen), icon)
  }

  func testMovesAnIconHiddenOffTheLeftEdgeToTheRightEndOfTheMenuBar() {
    let icon = CGRect(x: -943, y: 1219, width: 24, height: 24)

    XCTAssertEqual(
      PopoverAnchorPlacement.rect(icon: icon, screen: screen),
      CGRect(x: 1888, y: 1219, width: 24, height: 24))
  }

  func testKeepsTheMovedAnchorInsideTheScreenVertically() {
    let icon = CGRect(x: -943, y: 1300, width: 24, height: 24)

    XCTAssertEqual(PopoverAnchorPlacement.rect(icon: icon, screen: screen).maxY, screen.maxY)
  }
}
