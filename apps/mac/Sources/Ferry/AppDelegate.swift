import AppKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
  private var composition: AppComposition?
  private var statusItem: StatusItemController?
  private var finderService: FinderService?

  func applicationDidFinishLaunching(_ notification: Notification) {
    let composition = AppComposition()
    let statusItem = StatusItemController(
      popover: composition.popover, settings: composition.settings)
    let finderService = FinderService { [weak statusItem] urls in
      statusItem?.send(urls)
    }
    NSApp.servicesProvider = finderService
    NSUpdateDynamicServices()
    self.statusItem = statusItem
    self.finderService = finderService
    self.composition = composition
    composition.launch()
  }

  func applicationWillTerminate(_ notification: Notification) {
    composition?.server.stop()
  }
}
