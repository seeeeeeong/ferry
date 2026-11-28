import FerryCore
import SwiftUI

struct SentRow: View {
  let file: SentFile
  let onWithdraw: () -> Void
  @State private var hovering = false

  var body: some View {
    TransferRow(
      name: file.name, note: note, hovering: hovering,
      noteColor: file.lastDownloadMs == nil ? Tokens.muted : Tokens.success
    ) {
      Button(action: onWithdraw) {
        Image(systemName: "xmark.circle.fill").foregroundStyle(Tokens.muted)
      }
      .buttonStyle(.plain)
      .help("Stop offering this file")
      .opacity(hovering ? 1 : 0)
      .allowsHitTesting(hovering)
    }
    .onHover { hovering = $0 }
  }

  private var note: String {
    guard let elapsedMs = file.lastDownloadMs else {
      return "\(TransferFormat.bytes(Double(file.size))) · Waiting"
    }
    return "Downloaded · \(TransferFormat.rate(bytes: file.size, elapsedMs: elapsedMs))"
  }
}

struct ReceivingRow: View {
  let upload: IncomingUpload

  var body: some View {
    TransferRow(name: upload.name, note: note, hovering: false, fraction: upload.fraction) {
      EmptyView()
    }
  }

  private var note: String {
    let received = TransferFormat.bytes(Double(upload.receivedBytes))
    let total = TransferFormat.bytes(Double(upload.totalBytes))
    return "\(received) of \(total) · \(Int(upload.fraction * 100))%"
  }
}

struct ReceivedRow: View {
  let file: ReceivedFile
  let onReveal: () -> Void
  @State private var hovering = false

  var body: some View {
    TimelineView(.periodic(from: .now, by: 30)) { context in
      TransferRow(name: file.name, note: note(at: context.date), hovering: hovering) {
        Image(systemName: "magnifyingglass")
          .font(.system(size: 12, weight: .semibold))
          .foregroundStyle(Tokens.muted)
          .opacity(hovering ? 1 : 0)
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
  var fraction: Double?
  var noteColor = Tokens.muted
  @ViewBuilder let accessory: Accessory

  var body: some View {
    HStack(spacing: 9) {
      FileTile(name: name)
      VStack(alignment: .leading, spacing: 1) {
        Text(name).font(.system(size: 13)).lineLimit(1).truncationMode(.middle)
        Text(note).font(Tokens.numbers).foregroundStyle(noteColor).lineLimit(1)
        if let fraction {
          ProgressLine(fraction: fraction).padding(.top, 3)
        }
      }
      Spacer(minLength: 4)
      accessory
    }
    .padding(.vertical, 5)
    .padding(.horizontal, Tokens.rowBleed)
    .background(
      hovering ? Tokens.rowHover : .clear,
      in: RoundedRectangle(cornerRadius: Tokens.radiusRow, style: .continuous)
    )
    .padding(.horizontal, -Tokens.rowBleed)
    .contentShape(Rectangle())
  }
}
