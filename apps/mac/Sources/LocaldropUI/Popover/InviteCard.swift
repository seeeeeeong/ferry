import LocaldropCore
import SwiftUI

struct InviteCard: View {
  let dashboard: Dashboard
  let onRestart: () -> Void

  var body: some View {
    content
      .padding(10)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(Tokens.field, in: RoundedRectangle(cornerRadius: Tokens.radiusInner))
      .overlay(
        RoundedRectangle(cornerRadius: Tokens.radiusInner).strokeBorder(Tokens.line))
  }

  @ViewBuilder private var content: some View {
    switch (dashboard.invite, dashboard.status) {
    case (.ready(let invite), _):
      ReadyInvite(invite: invite)
    case (_, .stopped(let reason)):
      StatusMessage(symbol: "exclamationmark.triangle", text: reason, actionTitle: "Restart") {
        onRestart()
      }
    case (.unavailable(let reason), _):
      StatusMessage(symbol: "wifi.slash", text: reason)
    default:
      HStack(spacing: 8) {
        ProgressView().controlSize(.small)
        Text("Starting").foregroundStyle(Tokens.muted)
      }
      .frame(height: Tokens.qrSide)
    }
  }
}

private struct ReadyInvite: View {
  let invite: Invite

  var body: some View {
    HStack(spacing: 12) {
      QRCodeView(text: invite.url)
      VStack(alignment: .leading, spacing: 4) {
        Text("Scan with your phone").font(.system(size: 13.5, weight: .semibold))
        Text("Opens right away on the same Wi-Fi or hotspot")
          .font(.system(size: 12))
          .foregroundStyle(Tokens.muted)
          .fixedSize(horizontal: false, vertical: true)
        Text("Link valid until \(expiry)")
          .font(Tokens.numbers)
          .foregroundStyle(Tokens.muted)
      }
    }
  }

  private var expiry: String {
    invite.expiresAt.formatted(.dateTime.hour().minute().locale(Tokens.english))
  }
}

private struct QRCodeView: View {
  let text: String

  var body: some View {
    Group {
      if let image = QRCodeImage.render(text, side: Tokens.qrSide - 14) {
        Image(nsImage: image).interpolation(.none)
      } else {
        Color.clear
      }
    }
    .padding(7)
    .frame(width: Tokens.qrSide, height: Tokens.qrSide)
    .background(Color.white, in: RoundedRectangle(cornerRadius: Tokens.radiusQR))
  }
}

private struct StatusMessage: View {
  let symbol: String
  let text: String
  var actionTitle: String?
  var action: () -> Void = {}

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Label(text, systemImage: symbol)
        .font(.system(size: 12))
        .foregroundStyle(Tokens.muted)
      if let actionTitle {
        Button(actionTitle, action: action)
      }
    }
    .frame(minHeight: Tokens.qrSide / 2)
  }
}
