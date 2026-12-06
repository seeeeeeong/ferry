import SwiftUI

struct PopoverFooter: View {
  let model: PopoverViewModel

  var body: some View {
    VStack(spacing: 8) {
      Rectangle().fill(Tokens.separator).frame(height: 0.5)
      HStack(spacing: 14) {
        FooterButton(title: "Open Folder", key: "o", action: model.openReceiveFolder)
          .help(model.receiveFolderPath)
        Spacer()
        FooterButton(title: "Settings", key: ",", action: model.showSettings)
        FooterButton(title: "Quit", key: "q", action: model.quit)
      }
      .padding(.horizontal, 14)
    }
    .padding(.bottom, 10)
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
        Text("⌘\(String(key).uppercased())")
      }
    }
    .buttonStyle(.plain)
    .keyboardShortcut(KeyEquivalent(key))
    .font(.system(size: 12))
    .foregroundStyle(hovering ? Tokens.text : Tokens.muted)
    .onHover { hovering = $0 }
  }
}
