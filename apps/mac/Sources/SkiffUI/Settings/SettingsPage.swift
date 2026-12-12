import SkiffCore
import SwiftUI

struct SettingsPage: View {
  @ObservedObject var model: SettingsViewModel
  let onBack: () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      SettingsHeader(onBack: onBack)
      VStack(spacing: 0) {
        SettingRow(title: "Save files to") {
          Button("Change…", action: model.chooseReceiveFolder).controlSize(.small)
        } detail: {
          Text(model.overview.settings.receiveDirectory.path).lineLimit(1).truncationMode(.head)
        }
        SettingDivider()
        SettingRow(title: "Links stay valid for") {
          Picker("", selection: inviteTtl) {
            ForEach(InviteTtl.choices, id: \.self) { ttl in
              Text("\(ttl.minutes) minutes").tag(ttl)
            }
          }
          .labelsHidden()
          .controlSize(.small)
          .fixedSize()
        }
        SettingDivider()
        SettingRow(title: "Open at login") {
          Toggle("", isOn: launchAtLogin).labelsHidden().toggleStyle(.switch).controlSize(.small)
        }
        SettingDivider()
        MeasurementsRow(isOn: recordsMeasurements)
      }
      .glassCard()
    }
    .onAppear(perform: model.refresh)
  }

  private var inviteTtl: Binding<InviteTtl> {
    Binding(get: { model.overview.settings.inviteTtl }, set: model.changeInviteTtl)
  }

  private var recordsMeasurements: Binding<Bool> {
    Binding(
      get: { model.overview.settings.recordsMeasurements }, set: model.setRecordsMeasurements)
  }

  private var launchAtLogin: Binding<Bool> {
    Binding(get: { model.overview.launchAtLogin }, set: model.setLaunchAtLogin)
  }
}

private struct MeasurementsRow: View {
  let isOn: Binding<Bool>

  var body: some View {
    SettingRow(title: "Record speed measurements") {
      Toggle("", isOn: isOn).labelsHidden().toggleStyle(.switch).controlSize(.small)
    } detail: {
      Text("Open /bench.html on the phone. Results go to Application Support/skiff/bench.")
        .fixedSize(horizontal: false, vertical: true)
    }
  }
}

private struct SettingsHeader: View {
  let onBack: () -> Void

  var body: some View {
    HStack(spacing: 4) {
      Button(action: onBack) {
        Image(systemName: "chevron.left").font(.system(size: 14, weight: .semibold))
      }
      .buttonStyle(.plain)
      .foregroundStyle(Tokens.accent)
      .accessibilityLabel("Back")
      Text("Settings").font(.system(size: 15, weight: .bold))
      Spacer()
    }
  }
}

private struct SettingDivider: View {
  var body: some View {
    Rectangle().fill(Tokens.separator).frame(height: 0.5).padding(.leading, 12)
  }
}

private struct SettingRow<Control: View, Detail: View>: View {
  let title: String
  @ViewBuilder let control: Control
  @ViewBuilder var detail: Detail

  var body: some View {
    VStack(alignment: .leading, spacing: 3) {
      HStack(spacing: 10) {
        Text(title).font(.system(size: 13))
        Spacer(minLength: 8)
        control
      }
      detail
        .font(.system(size: 11))
        .foregroundStyle(Tokens.muted)
    }
    .padding(.horizontal, 12)
    .padding(.vertical, 9)
  }
}

extension SettingRow where Detail == EmptyView {
  init(title: String, @ViewBuilder control: () -> Control) {
    self.init(title: title, control: control, detail: { EmptyView() })
  }
}
