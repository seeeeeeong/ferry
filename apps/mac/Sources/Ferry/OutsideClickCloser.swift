import AppKit

@MainActor
final class OutsideClickCloser {
  private static let escapeKey: UInt16 = 53

  private var monitors: [Any] = []
  private var pressed = false
  private var dragged = false
  private let onClose: () -> Void

  init(onClose: @escaping () -> Void) {
    self.onClose = onClose
  }

  func start() {
    stop()
    monitors = [
      global([.leftMouseDown, .rightMouseDown]) { $0.press() },
      global([.leftMouseDragged]) { $0.dragged = true },
      global([.leftMouseUp, .rightMouseUp]) { $0.release() },
      escapeMonitor(),
    ].compactMap { $0 }
  }

  private func global(
    _ mask: NSEvent.EventTypeMask, _ action: @escaping @MainActor (OutsideClickCloser) -> Void
  ) -> Any? {
    NSEvent.addGlobalMonitorForEvents(matching: mask) { [weak self] _ in
      MainActor.assumeIsolated {
        if let self {
          action(self)
        }
      }
    }
  }

  private func escapeMonitor() -> Any? {
    NSEvent.addLocalMonitorForEvents(matching: [.keyDown]) { [weak self] event in
      guard event.keyCode == Self.escapeKey else {
        return event
      }
      MainActor.assumeIsolated { self?.onClose() }
      return nil
    }
  }

  func stop() {
    monitors.forEach(NSEvent.removeMonitor)
    monitors = []
    pressed = false
    dragged = false
  }

  private func press() {
    pressed = true
    dragged = false
  }

  private func release() {
    let shouldClose = pressed && !dragged
    pressed = false
    dragged = false
    if shouldClose {
      onClose()
    }
  }
}
