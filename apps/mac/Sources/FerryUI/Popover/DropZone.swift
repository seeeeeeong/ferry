import SwiftUI

struct DropZone: View {
  let onDrop: ([URL]) -> Void
  let onChoose: () -> Void
  @State private var targeted = false

  var body: some View {
    HStack(spacing: 12) {
      PulseTarget(fast: targeted)
      VStack(alignment: .leading, spacing: 2) {
        Text("Drop files to send to your phone")
          .font(.system(size: 13, weight: .semibold))
          .foregroundStyle(Tokens.accent)
        Text("or drag them onto the menu bar icon")
          .font(.system(size: 11))
          .foregroundStyle(Tokens.muted)
      }
      Spacer(minLength: 0)
    }
    .padding(12)
    .frame(maxWidth: .infinity)
    .glassCard(fill: targeted ? Tokens.accent.opacity(0.22) : Tokens.accentSoft)
    .overlay(
      RoundedRectangle(cornerRadius: Tokens.radiusInner, style: .continuous)
        .strokeBorder(Tokens.accent, lineWidth: targeted ? 2 : 0)
    )
    .animation(.easeOut(duration: 0.2), value: targeted)
    .contentShape(Rectangle())
    .onTapGesture(perform: onChoose)
    .dropDestination(for: URL.self) { urls, _ in
      onDrop(urls)
      return !urls.isEmpty
    } isTargeted: {
      targeted = $0
    }
  }
}

private struct PulseTarget: View {
  let fast: Bool

  var body: some View {
    TimelineView(.animation) { context in
      ZStack {
        PulseRing(phase: phase(at: context.date, offset: 0))
        PulseRing(phase: phase(at: context.date, offset: 0.5))
        Circle()
          .fill(Tokens.accent)
          .frame(width: 34, height: 34)
          .shadow(color: Tokens.accent.opacity(0.45), radius: 6, y: 3)
        Image(systemName: "arrow.up")
          .font(.system(size: 15, weight: .bold))
          .foregroundStyle(.white)
      }
    }
    .frame(width: 44, height: 44)
    .accessibilityHidden(true)
  }

  private func phase(at date: Date, offset: Double) -> Double {
    let period = fast ? 1.2 : 2.8
    let progress = date.timeIntervalSinceReferenceDate / period + offset
    return progress - progress.rounded(.down)
  }
}

private struct PulseRing: View {
  let phase: Double

  var body: some View {
    Circle()
      .strokeBorder(Tokens.accent, lineWidth: 1)
      .scaleEffect(0.7 + 0.65 * phase)
      .opacity(0.6 * (1 - phase))
  }
}
