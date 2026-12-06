import AppKit
import FerryAdapter
import FerryCore
import FerryUI

@MainActor
struct AppComposition {
  let server: SuperviseServer
  let popover: PopoverViewModel
  let settings: SettingsViewModel
  private let notifier: UserNotificationNotifier
  private let dashboard: TrackDashboard

  init() {
    let store = UserDefaultsSettingsStore()
    let revealer = WorkspaceFileRevealer()
    let loginItem = ServiceLoginItemSwitch()
    let clock = SystemClock()
    let server = SuperviseServer(
      SuperviseServer.Dependencies(
        runner: ProcessServerRunner(files: ServerFiles.locate()), settings: store,
        scheduler: MainQueueScheduler(), clock: clock))
    notifier = UserNotificationNotifier(revealer: revealer)
    dashboard = TrackDashboard(notifier: notifier, clock: clock)
    popover = Self.popover(server: server, store: store, revealer: revealer)
    settings = Self.settings(server: server, store: store, loginItem: loginItem)
    server.observer = dashboard
    dashboard.presenter = popover
    self.server = server
  }

  func launch() {
    notifier.requestPermission()
    server.start()
  }

  private static func popover(
    server: SuperviseServer, store: SettingsStore, revealer: FileRevealer
  ) -> PopoverViewModel {
    PopoverViewModel(
      transfers: PopoverViewModel.TransferActions(
        offer: OfferFiles(server: server),
        reveal: RevealReceived(revealer: revealer),
        openFolder: OpenReceiveFolder(revealer: revealer, settings: store),
        changeFolder: ChangeReceiveFolder(store: store, server: server)),
      server: server,
      onQuit: { NSApp.terminate(nil) })
  }

  private static func settings(
    server: SuperviseServer, store: SettingsStore, loginItem: LoginItemSwitch
  ) -> SettingsViewModel {
    SettingsViewModel(
      actions: SettingsViewModel.Actions(
        load: LoadSettings(store: store, loginItem: loginItem),
        changeFolder: ChangeReceiveFolder(store: store, server: server),
        changeTtl: ChangeInviteTtl(store: store, server: server),
        toggles: (
          login: ToggleLaunchAtLogin(loginItem: loginItem),
          measurements: ToggleMeasurements(store: store, server: server)
        )))
  }
}
