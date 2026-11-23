import LocaldropCore
import SwiftUI

struct PopoverView: View {
  @ObservedObject var model: AppModel

  var body: some View {
    Group {
      switch model.page {
      case .main:
        MainPage(model: model)
      case .settings:
        SettingsPage(model: model)
      }
    }
    .padding(12)
    .frame(width: Tokens.popoverWidth)
    .foregroundStyle(Tokens.text)
    .background(Tokens.popoverBackground)
  }
}

private struct MainPage: View {
  @ObservedObject var model: AppModel

  var body: some View {
    VStack(alignment: .leading, spacing: Tokens.gap) {
      Header(state: model.state)
      InviteCard(state: model.state, onRestart: model.start)
      DropZone(onDrop: model.offer, onChoose: model.chooseFilesToOffer)
      if !model.state.sent.isEmpty {
        Section(title: "Sent") {
          ForEach(model.state.sent) { item in
            SentRow(item: item) { model.withdraw(item) }
          }
        }
      }
      if !model.state.received.isEmpty {
        Section(title: "Received") {
          ForEach(model.state.received) { item in
            ReceivedRow(item: item) { model.reveal(item) }
          }
        }
      }
      if let error = model.state.lastError {
        Text(error).font(.system(size: 11)).foregroundStyle(Tokens.danger)
      }
      Footer(model: model)
    }
  }
}

private struct Header: View {
  let state: AppState

  var body: some View {
    HStack {
      Text("localdrop").font(.system(size: 15, weight: .bold)).tracking(-0.3)
      Spacer()
      Text(subtitle).font(Tokens.numbers).foregroundStyle(Tokens.muted)
    }
  }

  private var subtitle: String {
    if let invite = state.invite {
      return "\(invite.interfaceName) · \(invite.address)"
    }
    switch state.server {
    case .starting: return "Starting"
    case .running: return "No network"
    case .stopped: return "Stopped"
    }
  }
}

private struct Section<Content: View>: View {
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
  @ObservedObject var model: AppModel

  var body: some View {
    VStack(spacing: 8) {
      Divider()
      HStack {
        Button("Open Downloads", action: model.openReceiveFolder)
          .keyboardShortcut("o")
        Spacer()
        Button("Settings") { model.page = .settings }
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
