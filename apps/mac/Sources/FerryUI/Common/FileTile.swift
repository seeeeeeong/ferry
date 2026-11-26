import FerryCore
import SwiftUI

struct FileTile: View {
  let name: String

  var body: some View {
    Text(TransferFormat.badge(for: name))
      .font(.system(size: 8.5, weight: .bold, design: .rounded))
      .foregroundStyle(.white)
      .frame(width: Tokens.tileSide, height: Tokens.tileSide)
      .background(
        LinearGradient(
          colors: Tokens.fileGradient(FileKind(fileName: name)), startPoint: .topLeading,
          endPoint: .bottomTrailing),
        in: RoundedRectangle(cornerRadius: Tokens.radiusTile, style: .continuous)
      )
      .accessibilityHidden(true)
  }
}

struct ProgressLine: View {
  let fraction: Double

  var body: some View {
    GeometryReader { geometry in
      Capsule()
        .fill(Tokens.track)
        .overlay(alignment: .leading) {
          Capsule().fill(Tokens.accent).frame(width: geometry.size.width * fraction)
        }
    }
    .frame(height: 3)
  }
}
