import Foundation
import LocaldropCore

@MainActor
public final class PopoverViewModel: ObservableObject, DashboardPresenter {
  public enum Page {
    case main
    case settings
  }

  public struct TransferActions {
    let offer: OfferFiles
    let withdraw: WithdrawOffer
    let reveal: RevealReceived
    let openFolder: OpenReceiveFolder

    public init(
      offer: OfferFiles, withdraw: WithdrawOffer, reveal: RevealReceived,
      openFolder: OpenReceiveFolder
    ) {
      self.offer = offer
      self.withdraw = withdraw
      self.reveal = reveal
      self.openFolder = openFolder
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

  public func offer(_ files: [URL]) {
    transfers.offer.execute(files)
  }

  func showSettings() {
    page = .settings
  }

  func chooseFilesToOffer() {
    offer(FilePanels.chooseFiles())
  }

  func withdraw(_ file: SentFile) {
    transfers.withdraw.execute(file)
  }

  func reveal(_ file: ReceivedFile) {
    transfers.reveal.execute(file)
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
