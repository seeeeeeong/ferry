import FerryCore
import SwiftUI

struct MainPage: View {
  @ObservedObject var model: PopoverViewModel

  private var transfers: TransferLog { model.dashboard.transfers }

  var body: some View {
    VStack(alignment: .leading, spacing: Tokens.gap) {
      Header(dashboard: model.dashboard)
      InviteCard(dashboard: model.dashboard, onRestart: model.restartServer)
      DropZone(onDrop: model.offer, onChoose: model.chooseFilesToOffer)
      if !transfers.receiving.isEmpty {
        TransferSection(title: "Receiving") {
          ForEach(transfers.receiving) { upload in
            ReceivingRow(upload: upload)
          }
        }
      }
      if !transfers.sent.isEmpty {
        TransferSection(title: "Sent") {
          ForEach(transfers.sent) { file in
            SentRow(file: file) { model.withdraw(file) }
          }
        }
      }
      if !transfers.received.isEmpty {
        TransferSection(title: "Received") {
          ForEach(transfers.received) { file in
            ReceivedRow(file: file) { model.reveal(file) }
          }
        }
      }
      if let error = model.dashboard.lastError {
        Text(error).font(.system(size: 11)).foregroundStyle(Tokens.danger)
      }
      Footer(model: model)
    }
  }
}

private struct Header: View {
  let dashboard: Dashboard

  var body: some View {
    HStack {
      Text("ferry").font(.system(size: 15, weight: .bold)).tracking(-0.3)
      Spacer()
      Text(subtitle).font(Tokens.numbers).foregroundStyle(Tokens.muted)
    }
  }

  private var subtitle: String {
    if case .ready(let invite) = dashboard.invite {
      return "\(invite.interfaceName) · \(invite.address)"
    }
    switch dashboard.status {
    case .starting: return "Starting"
    case .running: return "No network"
    case .stopped: return "Stopped"
    }
  }
}

private struct TransferSection<Content: View>: View {
  let title: String
  @ViewBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(title).font(.system(size: 11, weight: .semibold)).foregroundStyle(Tokens.muted)
      content
    }
  }
}

private struct Footer: View {
  let model: PopoverViewModel

  var body: some View {
    VStack(spacing: 8) {
      Divider()
      HStack {
        Button("Open Downloads", action: model.openReceiveFolder)
          .keyboardShortcut("o")
        Spacer()
        Button("Settings", action: model.showSettings)
          .keyboardShortcut(",")
        Button("Quit", action: model.quit)
          .keyboardShortcut("q")
      }
      .buttonStyle(.plain)
      .font(.system(size: 12))
      .foregroundStyle(Tokens.muted)
    }
  }
}
