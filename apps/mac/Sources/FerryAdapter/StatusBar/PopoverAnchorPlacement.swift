import CoreGraphics

public enum PopoverAnchorPlacement {
  static let rightInset: CGFloat = 8

  public static func rect(icon: CGRect, screen: CGRect) -> CGRect {
    if screen.contains(CGPoint(x: icon.midX, y: icon.midY)) {
      return icon
    }
    return CGRect(
      x: screen.maxX - rightInset - icon.width,
      y: min(max(icon.minY, screen.minY), screen.maxY - icon.height),
      width: icon.width,
      height: icon.height)
  }
}
