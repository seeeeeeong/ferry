import SwiftUI

struct GlassCard: ViewModifier {
  var fill = Tokens.card

  func body(content: Content) -> some View {
    content
      .background(fill, in: RoundedRectangle(cornerRadius: Tokens.radiusInner, style: .continuous))
      .overlay(
        RoundedRectangle(cornerRadius: Tokens.radiusInner, style: .continuous)
          .strokeBorder(Tokens.cardLine, lineWidth: 0.5)
      )
  }
}

extension View {
  func glassCard(fill: Color = Tokens.card) -> some View {
    modifier(GlassCard(fill: fill))
  }
}
