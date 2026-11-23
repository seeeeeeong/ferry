import SwiftUI

struct SettingsPage: View {
  @ObservedObject var model: AppModel

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      HStack {
        Button {
          model.page = .main
        } label: {
          Label("Back", systemImage: "chevron.left")
        }
        .buttonStyle(.plain)
        .foregroundStyle(Tokens.accent)
        Spacer()
        Text("Settings").font(.system(size: 15, weight: .bold))
      }
      SettingRow(title: "Save files to") {
        HStack {
          Text(model.preferences.receiveDirectory.path)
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
          ForEach(Preferences.inviteTtlChoices, id: \.self) { minutes in
            Text("\(minutes) minutes").tag(minutes)
          }
        }
        .labelsHidden()
      }
      Toggle("Open at login", isOn: launchAtLogin)
        .toggleStyle(.switch)
        .font(.system(size: 13))
    }
  }

  private var inviteTtl: Binding<Int> {
    Binding(
      get: { model.preferences.inviteTtlMinutes },
      set: { model.setInviteTtl(minutes: $0) })
  }

  private var launchAtLogin: Binding<Bool> {
    Binding(get: { model.launchAtLogin }, set: { model.setLaunchAtLogin($0) })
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
