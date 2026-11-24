import LocaldropCore
import SwiftUI

struct SettingsPage: View {
  @ObservedObject var model: SettingsViewModel
  let onBack: () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      SettingsHeader(onBack: onBack)
      SettingRow(title: "Save files to") {
        HStack {
          Text(model.overview.settings.receiveDirectory.path)
            .font(.system(size: 11))
            .foregroundStyle(Tokens.muted)
            .lineLimit(1)
            .truncationMode(.head)
          Spacer()
          Button("Change…", action: model.chooseReceiveFolder)
        }
      }
      SettingRow(title: "Links stay valid for") {
        Picker("", selection: inviteTtl) {
          ForEach(InviteTtl.choices, id: \.self) { ttl in
            Text("\(ttl.minutes) minutes").tag(ttl)
          }
        }
        .labelsHidden()
      }
      Toggle("Open at login", isOn: launchAtLogin)
        .toggleStyle(.switch)
        .font(.system(size: 13))
    }
    .onAppear(perform: model.refresh)
  }

  private var inviteTtl: Binding<InviteTtl> {
    Binding(get: { model.overview.settings.inviteTtl }, set: model.changeInviteTtl)
  }

  private var launchAtLogin: Binding<Bool> {
    Binding(get: { model.overview.launchAtLogin }, set: model.setLaunchAtLogin)
  }
}

private struct SettingsHeader: View {
  let onBack: () -> Void

  var body: some View {
    HStack {
      Button(action: onBack) {
        Label("Back", systemImage: "chevron.left")
      }
      .buttonStyle(.plain)
      .foregroundStyle(Tokens.accent)
      Spacer()
      Text("Settings").font(.system(size: 15, weight: .bold))
    }
  }
}

private struct SettingRow<Content: View>: View {
  let title: String
  @ViewBuilder let content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(title).font(.system(size: 12, weight: .semibold)).foregroundStyle(Tokens.muted)
      content
    }
  }
}
