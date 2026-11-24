import FerryCore
import SwiftUI

struct SentRow: View {
  let file: SentFile
  let onWithdraw: () -> Void
  @State private var hovering = false

  var body: some View {
    TransferRow(name: file.name, note: note, hovering: hovering) {
      if hovering {
        Button(action: onWithdraw) {
          Image(systemName: "xmark.circle.fill").foregroundStyle(Tokens.muted)
        }
        .buttonStyle(.plain)
        .help("Stop offering this file")
      }
    }
    .onHover { hovering = $0 }
  }

  private var note: String {
    guard let elapsedMs = file.lastDownloadMs else {
      return "Waiting"
    }
    return "Downloaded · \(TransferFormat.rate(bytes: file.size, elapsedMs: elapsedMs))"
  }
}

struct ReceivingRow: View {
  let upload: IncomingUpload

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      TransferRow(name: upload.name, note: note, hovering: false) {
        EmptyView()
      }
      ProgressView(value: upload.fraction)
        .progressViewStyle(.linear)
        .tint(Tokens.accent)
    }
  }

  private var note: String {
    let received = TransferFormat.bytes(Double(upload.receivedBytes))
    let total = TransferFormat.bytes(Double(upload.totalBytes))
    return "\(received) of \(total)"
  }
}

struct ReceivedRow: View {
  let file: ReceivedFile
  let onReveal: () -> Void
  @State private var hovering = false

  var body: some View {
    TimelineView(.periodic(from: .now, by: 30)) { context in
      TransferRow(name: file.name, note: note(at: context.date), hovering: hovering) {
        EmptyView()
      }
    }
    .onHover { hovering = $0 }
    .onTapGesture(perform: onReveal)
    .help("Show in Finder")
  }

  private func note(at now: Date) -> String {
    let size = TransferFormat.bytes(Double(file.size))
    return "\(size) · \(TransferFormat.age(of: file.receivedAt, now: now))"
  }
}

private struct TransferRow<Accessory: View>: View {
  let name: String
  let note: String
  let hovering: Bool
  @ViewBuilder let accessory: Accessory

  var body: some View {
    HStack(spacing: 10) {
      Text(TransferFormat.badge(for: name))
        .font(.system(size: 9, weight: .bold))
        .foregroundStyle(Tokens.accent)
        .frame(width: 30, height: 30)
        .background(Tokens.accentSoft, in: RoundedRectangle(cornerRadius: Tokens.radiusThumb))
      Text(name).font(.system(size: 12.5)).lineLimit(1).truncationMode(.middle)
      Spacer(minLength: 4)
      Text(note).font(Tokens.numbers).foregroundStyle(Tokens.muted).lineLimit(1)
      accessory
    }
    .padding(6)
    .background(
      hovering ? Tokens.rowHover : .clear, in: RoundedRectangle(cornerRadius: Tokens.radiusRow)
    )
    .padding(.horizontal, -6)
    .contentShape(Rectangle())
  }
}
