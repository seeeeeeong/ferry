import AppKit
import LocaldropCore

@MainActor
final class AppModel: ObservableObject {
  enum Page {
    case main
    case settings
  }

  @Published private(set) var state = AppState()
  @Published var page: Page = .main
  @Published private(set) var launchAtLogin = LoginItem.isEnabled

  let preferences: Preferences
  private let server: ServerProcess?
  private let notifier: Notifier
  private var restartPolicy = RestartPolicy()
  private var stopping = false
  private var restartAfterExit = false

  init(preferences: Preferences, server: ServerProcess?, notifier: Notifier) {
    self.preferences = preferences
    self.server = server
    self.notifier = notifier
    server?.onEvent = { [weak self] event in self?.handle(event) }
    server?.onExit = { [weak self] status in self?.handleExit(status) }
  }

  var receiveDirectory: URL {
    if case .running(_, let directory) = state.server {
      return URL(fileURLWithPath: directory)
    }
    return preferences.receiveDirectory
  }

  func start() {
    guard let server else {
      state.serverStopped(reason: "The bundled server is missing. Rebuild the app.")
      return
    }
    stopping = false
    state.serverStarting()
    do {
      try server.start(preferences.launch)
    } catch {
      state.serverStopped(reason: error.localizedDescription)
    }
  }

  func shutdown() {
    stopping = true
    server?.stop()
  }

  func restart() {
    restartAfterExit = true
    shutdown()
  }

  func offer(_ urls: [URL]) {
    for url in urls {
      server?.send(.offer(path: url.path))
    }
  }

  func withdraw(_ item: SentItem) {
    server?.send(.withdraw(id: item.id))
  }

  func reveal(_ item: ReceivedItem) {
    NSWorkspace.shared.activateFileViewerSelecting([fileURL(for: item)])
  }

  func openReceiveFolder() {
    NSWorkspace.shared.open(receiveDirectory)
  }

  func chooseFilesToOffer() {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = true
    panel.canChooseDirectories = false
    NSApp.activate(ignoringOtherApps: true)
    if panel.runModal() == .OK {
      offer(panel.urls)
    }
  }

  func chooseReceiveFolder() {
    let panel = NSOpenPanel()
    panel.canChooseFiles = false
    panel.canChooseDirectories = true
    panel.canCreateDirectories = true
    NSApp.activate(ignoringOtherApps: true)
    guard panel.runModal() == .OK, let url = panel.url else {
      return
    }
    preferences.receiveDirectory = url
    restart()
  }

  func setInviteTtl(minutes: Int) {
    preferences.inviteTtlMinutes = minutes
    restart()
  }

  func setLaunchAtLogin(_ enabled: Bool) {
    try? LoginItem.setEnabled(enabled)
    launchAtLogin = LoginItem.isEnabled
  }

  func quit() {
    NSApp.terminate(nil)
  }

  private func fileURL(for item: ReceivedItem) -> URL {
    receiveDirectory.appendingPathComponent(item.name)
  }

  private func handle(_ event: HostEvent) {
    state.apply(event, at: Date())
    switch event {
    case .filesReceived(let files):
      for item in state.received.prefix(files.count) {
        notifier.notifyReceived(item, at: fileURL(for: item))
      }
    case .textReceived(let length):
      notifier.notifyText(length: length)
    default:
      break
    }
  }

  private func handleExit(_ status: Int32) {
    if restartAfterExit {
      restartAfterExit = false
      start()
      return
    }
    guard !stopping else {
      return
    }
    state.serverStopped(reason: "The server stopped unexpectedly (exit \(status)).")
    if restartPolicy.shouldRestart(afterExitAt: Date()) {
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.start() }
    }
  }
}
