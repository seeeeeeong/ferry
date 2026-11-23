import AppKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
  private var model: AppModel?
  private var statusItem: StatusItemController?

  func applicationDidFinishLaunching(_ notification: Notification) {
    let notifier = Notifier()
    notifier.requestPermission()
    let model = AppModel(
      preferences: Preferences(),
      server: ServerFiles.locate().map(ServerProcess.init(files:)),
      notifier: notifier)
    statusItem = StatusItemController(model: model)
    self.model = model
    model.start()
  }

  func applicationWillTerminate(_ notification: Notification) {
    model?.shutdown()
  }
}
