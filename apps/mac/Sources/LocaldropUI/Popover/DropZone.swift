import SwiftUI

struct DropZone: View {
  let onDrop: ([URL]) -> Void
  let onChoose: () -> Void
  @State private var targeted = false

  var body: some View {
    VStack(spacing: 2) {
      FileStack().padding(.bottom, 4)
      Text("Drop files to send to your phone")
        .font(.system(size: 13, weight: .semibold))
        .foregroundStyle(Tokens.accent)
      Text("or drag them onto the menu bar icon")
        .font(.system(size: 11))
        .foregroundStyle(Tokens.muted)
    }
    .padding(14)
    .frame(maxWidth: .infinity)
    .background(Tokens.accentSoft, in: RoundedRectangle(cornerRadius: Tokens.radiusInner))
    .overlay(
      RoundedRectangle(cornerRadius: Tokens.radiusInner).strokeBorder(Tokens.accent, lineWidth: 3)
    )
    .overlay(
      RoundedRectangle(cornerRadius: Tokens.radiusInner + 4)
        .strokeBorder(Tokens.accent.opacity(targeted ? 0.3 : 0.12), lineWidth: 4)
        .padding(-4)
    )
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

private struct FileCard {
  let angle: Double
  let offset: CGFloat
  let colors: [Color]
}

private struct FileStack: View {
  private let cards = [
    FileCard(
      angle: -9, offset: -6,
      colors: [Color(red: 1, green: 0.83, blue: 0.56), Color(red: 0.88, green: 0.54, blue: 0.16)]),
    FileCard(
      angle: 6, offset: 6,
      colors: [
        Color(red: 0.72, green: 0.94, blue: 0.76), Color(red: 0.18, green: 0.65, blue: 0.35),
      ]),
    FileCard(
      angle: 0, offset: 0,
      colors: [Color(red: 0.56, green: 0.77, blue: 1), Color(red: 0.16, green: 0.44, blue: 0.86)]),
  ]

  var body: some View {
    ZStack {
      ForEach(cards.indices, id: \.self) { index in
        let card = cards[index]
        RoundedRectangle(cornerRadius: 6)
          .fill(LinearGradient(colors: card.colors, startPoint: .topLeading, endPoint: .bottom))
          .overlay(RoundedRectangle(cornerRadius: 6).strokeBorder(.white, lineWidth: 2))
          .frame(width: 40, height: 30)
          .shadow(color: .black.opacity(0.25), radius: 4, y: 2)
          .rotationEffect(.degrees(card.angle))
          .offset(x: card.offset)
      }
    }
    .frame(width: 56, height: 36)
  }
}
