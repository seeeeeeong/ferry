import AppKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
  private var composition: AppComposition?
  private var statusItem: StatusItemController?

  func applicationDidFinishLaunching(_ notification: Notification) {
    let composition = AppComposition()
    statusItem = StatusItemController(popover: composition.popover, settings: composition.settings)
    self.composition = composition
    composition.launch()
  }

  func applicationWillTerminate(_ notification: Notification) {
    composition?.server.stop()
  }
}
