import AppKit
import FerryCore
import SwiftUI

struct Wordmark: View {
  let readiness: Readiness
  let size: CGFloat
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    TimelineView(.animation(paused: !flows)) { context in
      Text("ferry")
        .font(Self.font(size: size))
        .tracking(-size * 0.035)
        .foregroundStyle(style(at: context.date))
    }
  }

  private var flows: Bool { readiness == .ready && !reduceMotion }

  private func style(at date: Date) -> AnyShapeStyle {
    if readiness == .unavailable {
      return AnyShapeStyle(Tokens.muted.opacity(0.75))
    }
    let phase =
      flows
      ? date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: Self.cycle) / Self.cycle
      : 0
    return AnyShapeStyle(
      LinearGradient(
        colors: [
          Tokens.accent, Tokens.accentTide, Tokens.accent, Tokens.accentTide, Tokens.accent,
        ],
        startPoint: UnitPoint(x: -phase, y: 0.5),
        endPoint: UnitPoint(x: 2 - phase, y: 0.5)))
  }

  private static let cycle: TimeInterval = 3
  private static let fontName = "FerryWordmark-Black"

  private static func font(size: CGFloat) -> Font {
    NSFont(name: fontName, size: size) == nil
      ? .system(size: size, weight: .black, design: .rounded)
      : .custom(fontName, size: size)
  }
}
