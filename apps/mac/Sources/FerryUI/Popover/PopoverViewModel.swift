import FerryCore
import Foundation

@MainActor
public final class PopoverViewModel: ObservableObject, DashboardPresenter {
  public enum Page {
    case main
    case settings
  }

  public struct TransferActions {
    let offer: OfferFiles
    let reveal: RevealReceived
    let openFolder: OpenReceiveFolder
    let changeFolder: ChangeReceiveFolder

    public init(
      offer: OfferFiles, reveal: RevealReceived, openFolder: OpenReceiveFolder,
      changeFolder: ChangeReceiveFolder
    ) {
      self.offer = offer
      self.reveal = reveal
      self.openFolder = openFolder
      self.changeFolder = changeFolder
    }
  }

  @Published public private(set) var dashboard = Dashboard()
  @Published var page = Page.main
  private let transfers: TransferActions
  private let server: ServerControl
  private let onQuit: () -> Void

  public init(transfers: TransferActions, server: ServerControl, onQuit: @escaping () -> Void) {
    self.transfers = transfers
    self.server = server
    self.onQuit = onQuit
  }

  public func present(_ dashboard: Dashboard) {
    self.dashboard = dashboard
  }

  public func showMain() {
    page = .main
  }

  public func offerFromMenuBar(_ files: [URL]) {
    transfers.offer.execute(files, to: dashboard.soleOnlineDevice?.id)
  }

  func offer(_ files: [URL], to target: String?) {
    transfers.offer.execute(files, to: target)
  }

  func chooseFiles(for target: String?) {
    offer(FilePanels.chooseFiles(), to: target)
  }

  func revealReceived(named name: String) {
    guard case .running(_, let folder) = dashboard.status else {
      return
    }
    transfers.reveal.execute(named: name, in: folder)
  }

  func changeReceiveFolder() {
    guard let folder = FilePanels.chooseFolder() else {
      return
    }
    transfers.changeFolder.execute(folder)
  }

  func showSettings() {
    page = .settings
  }

  func openReceiveFolder() {
    transfers.openFolder.execute()
  }

  func restartServer() {
    server.restart()
  }

  func quit() {
    onQuit()
  }
}
