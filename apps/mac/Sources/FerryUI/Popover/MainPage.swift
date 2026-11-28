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
      if transfers.hasEntries {
        TransferList(model: model)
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
    HStack(spacing: 8) {
      AppIcon(side: 24)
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

private struct TransferList: View {
  @ObservedObject var model: PopoverViewModel

  private var transfers: TransferLog { model.dashboard.transfers }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: Tokens.gap) {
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
      }
      .padding(.horizontal, Tokens.rowBleed)
    }
    .frame(maxHeight: Tokens.transferListMaxHeight)
    .padding(.horizontal, -Tokens.rowBleed)
  }
}

private struct TransferSection<Content: View>: View {
  let title: String
  @ViewBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(title)
        .font(.system(size: 11, weight: .semibold))
        .foregroundStyle(Tokens.muted)
        .padding(.leading, 2)
      content
    }
  }
}

private struct Footer: View {
  let model: PopoverViewModel

  var body: some View {
    VStack(spacing: 8) {
      Rectangle().fill(Tokens.separator).frame(height: 0.5)
      HStack(spacing: 14) {
        FooterButton(title: "Open Downloads", key: "o", action: model.openReceiveFolder)
        Spacer()
        FooterButton(title: "Settings", key: ",", action: model.showSettings)
        FooterButton(title: "Quit", key: "q", action: model.quit)
      }
    }
  }
}

private struct FooterButton: View {
  let title: String
  let key: Character
  let action: () -> Void
  @State private var hovering = false

  var body: some View {
    Button(action: action) {
      HStack(spacing: 3) {
        Text(title)
        Text("⌘\(String(key).uppercased())").opacity(0.55)
      }
    }
    .buttonStyle(.plain)
    .keyboardShortcut(KeyEquivalent(key))
    .font(.system(size: 12))
    .foregroundStyle(hovering ? Tokens.text : Tokens.muted)
    .onHover { hovering = $0 }
  }
}
