import Foundation
import LocaldropCore

@MainActor
public final class SettingsViewModel: ObservableObject {
  public struct Actions {
    let load: LoadSettings
    let changeFolder: ChangeReceiveFolder
    let changeTtl: ChangeInviteTtl
    let toggleLogin: ToggleLaunchAtLogin

    public init(
      load: LoadSettings, changeFolder: ChangeReceiveFolder, changeTtl: ChangeInviteTtl,
      toggleLogin: ToggleLaunchAtLogin
    ) {
      self.load = load
      self.changeFolder = changeFolder
      self.changeTtl = changeTtl
      self.toggleLogin = toggleLogin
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

  func setLaunchAtLogin(_ enabled: Bool) {
    _ = actions.toggleLogin.execute(enabled)
    refresh()
  }
}
