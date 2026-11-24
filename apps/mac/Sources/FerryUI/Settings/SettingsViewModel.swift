import FerryCore
import Foundation

@MainActor
public final class SettingsViewModel: ObservableObject {
  public struct Actions {
    let load: LoadSettings
    let changeFolder: ChangeReceiveFolder
    let changeTtl: ChangeInviteTtl
    let toggleLogin: ToggleLaunchAtLogin
    let toggleMeasurements: ToggleMeasurements

    public init(
      load: LoadSettings, changeFolder: ChangeReceiveFolder, changeTtl: ChangeInviteTtl,
      toggles: (login: ToggleLaunchAtLogin, measurements: ToggleMeasurements)
    ) {
      self.load = load
      self.changeFolder = changeFolder
      self.changeTtl = changeTtl
      self.toggleLogin = toggles.login
      self.toggleMeasurements = toggles.measurements
    }
  }

  @Published private(set) var overview: SettingsOverview
  private let actions: Actions

  public init(actions: Actions) {
    self.actions = actions
    overview = actions.load.execute()
  }

  func refresh() {
    overview = actions.load.execute()
  }

  func chooseReceiveFolder() {
    guard let folder = FilePanels.chooseFolder() else {
      return
    }
    actions.changeFolder.execute(folder)
    refresh()
  }

  func changeInviteTtl(_ ttl: InviteTtl) {
    actions.changeTtl.execute(ttl)
    refresh()
  }

  func setRecordsMeasurements(_ enabled: Bool) {
    actions.toggleMeasurements.execute(enabled)
    refresh()
  }

  func setLaunchAtLogin(_ enabled: Bool) {
    _ = actions.toggleLogin.execute(enabled)
    refresh()
  }
}
