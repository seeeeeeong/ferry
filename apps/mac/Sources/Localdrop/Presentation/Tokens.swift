import AppKit
import SwiftUI

enum Tokens {
  static let accent = dynamic(light: 0x007AFF, dark: 0x0A84FF)
  static let accentSoft = dynamic(light: 0xEEF5FF, dark: 0x0A84FF, darkAlpha: 0.16)
  static let field = dynamic(light: 0xF5F5F7, dark: 0x2C2C2E)
  static let line = dynamic(light: 0xECECF1, dark: 0x38383A)
  static let text = dynamic(light: 0x1D1D1F, dark: 0xF5F5F7)
  static let muted = dynamic(light: 0x6E6E73, dark: 0x98989D)
  static let success = dynamic(light: 0x34C759, dark: 0x30D158)
  static let danger = dynamic(light: 0xFF3B30, dark: 0xFF453A)
  static let rowHover = dynamic(light: 0x000000, dark: 0xFFFFFF, lightAlpha: 0.05, darkAlpha: 0.07)
  static let popoverBackground = dynamic(
    light: 0xFFFFFF, dark: 0x1C1C1E, lightAlpha: 0.94, darkAlpha: 0.94)

  static let radiusInner: CGFloat = 18
  static let radiusRow: CGFloat = 10
  static let radiusThumb: CGFloat = 8
  static let radiusQR: CGFloat = 14
  static let popoverWidth: CGFloat = 340
  static let qrSide: CGFloat = 112
  static let gap: CGFloat = 10

  static let numbers = Font.system(size: 11, design: .rounded).monospacedDigit()
  static let english = Locale(identifier: "en_US")

  private static let darkAppearances: Set<NSAppearance.Name> = [
    .darkAqua, .vibrantDark, .accessibilityHighContrastDarkAqua,
    .accessibilityHighContrastVibrantDark,
  ]
  private static let allAppearances: [NSAppearance.Name] =
    [
      .aqua, .vibrantLight, .accessibilityHighContrastAqua, .accessibilityHighContrastVibrantLight,
    ] + darkAppearances

  private static func dynamic(
    light: UInt32, dark: UInt32, lightAlpha: CGFloat = 1, darkAlpha: CGFloat = 1
  ) -> Color {
    Color(
      nsColor: NSColor(name: nil) { appearance in
        isDark(appearance)
          ? NSColor(hex: dark, alpha: darkAlpha) : NSColor(hex: light, alpha: lightAlpha)
      })
  }

  private static func isDark(_ appearance: NSAppearance) -> Bool {
    appearance.bestMatch(from: allAppearances).map(darkAppearances.contains) ?? false
  }
}

extension NSColor {
  convenience init(hex: UInt32, alpha: CGFloat) {
    self.init(
      srgbRed: CGFloat((hex >> 16) & 0xFF) / 255,
      green: CGFloat((hex >> 8) & 0xFF) / 255,
      blue: CGFloat(hex & 0xFF) / 255,
      alpha: alpha)
  }
}
