import SwiftUI

struct AppIcon: View {
  let side: CGFloat

  var body: some View {
    RoundedRectangle(cornerRadius: side * Tokens.iconCornerRatio, style: .continuous)
      .fill(
        LinearGradient(
          colors: [Tokens.iconTop, Tokens.iconBottom], startPoint: .top, endPoint: .bottom)
      )
      .overlay(
        TrayArrow()
          .stroke(
            .white, style: StrokeStyle(lineWidth: side * 0.09, lineCap: .round, lineJoin: .round))
      )
      .frame(width: side, height: side)
      .shadow(color: Tokens.iconBottom.opacity(0.35), radius: side * 0.12, y: side * 0.06)
      .accessibilityHidden(true)
  }
}

struct TrayArrow: Shape {
  func path(in rect: CGRect) -> Path {
    let point = { (x: CGFloat, y: CGFloat) in
      CGPoint(x: rect.minX + rect.width * x, y: rect.minY + rect.height * y)
    }
    var path = Path()
    path.move(to: point(0.5, 0.25))
    path.addLine(to: point(0.5, 0.66))
    path.move(to: point(0.33, 0.515))
    path.addLine(to: point(0.5, 0.685))
    path.addLine(to: point(0.67, 0.515))
    path.move(to: point(0.29, 0.78))
    path.addLine(to: point(0.71, 0.78))
    return path
  }
}
