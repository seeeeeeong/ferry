import FerryCore
import SwiftUI

struct HostPage: View {
  @ObservedObject var model: PopoverViewModel
  @State private var webHeight: CGFloat = 460

  private static let minHeight: CGFloat = 220
  private static let maxHeight: CGFloat = 560

  var body: some View {
    VStack(spacing: 0) {
      if let url = model.dashboard.hostUrl {
        HostWebView(url: url, bridge: bridge)
          .frame(height: min(max(webHeight, Self.minHeight), Self.maxHeight))
      } else {
        ServerStatusView(dashboard: model.dashboard, onRestart: model.restartServer)
      }
      PopoverFooter(model: model)
    }
    .frame(width: Tokens.popoverWidth)
  }

  private var bridge: HostBridge {
    HostBridge(
      onResize: { webHeight = $0 },
      onPickFiles: model.chooseFiles(for:),
      onOfferPaths: model.offer(_:to:),
      onReveal: model.revealReceived(named:),
      onChangeFolder: model.changeReceiveFolder)
  }
}

private struct ServerStatusView: View {
  let dashboard: Dashboard
  let onRestart: () -> Void

  var body: some View {
    VStack(spacing: 12) {
      Wordmark(readiness: dashboard.readiness, size: 26)
      Text(message).font(.system(size: 13)).foregroundStyle(Tokens.muted)
        .multilineTextAlignment(.center)
      if case .stopped = dashboard.status {
        Button("Restart", action: onRestart).controlSize(.small)
      }
    }
    .frame(maxWidth: .infinity)
    .padding(.vertical, 40)
    .padding(.horizontal, 16)
  }

  private var message: String {
    switch dashboard.status {
    case .starting, .running: "Starting"
    case .stopped(let reason): "ferry stopped: \(reason)"
    }
  }
}
