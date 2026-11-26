import AppKit

@MainActor
final class PopoverAnchorWindow {
  private let window: NSPanel

  init() {
    window = NSPanel(
      contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered,
      defer: true)
    window.isOpaque = false
    window.backgroundColor = .clear
    window.hasShadow = false
    window.ignoresMouseEvents = true
    window.level = .statusBar
    window.collectionBehavior = [
      .canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenAuxiliary,
    ]
  }

  var view: NSView? { window.contentView }

  func place(at rect: CGRect) {
    window.setFrame(rect, display: false)
    window.orderFrontRegardless()
  }

  func hide() {
    window.orderOut(nil)
  }
}
