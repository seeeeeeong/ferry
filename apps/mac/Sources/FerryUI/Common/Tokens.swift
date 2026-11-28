import AppKit
import FerryCore
import SwiftUI

enum Tokens {
  static let accent = dynamic(light: 0x007AFF, dark: 0x0A84FF)
  static let accentSoft = dynamic(light: 0x007AFF, dark: 0x0A84FF, lightAlpha: 0.12, darkAlpha: 0.2)
  static let card = dynamic(light: 0xFFFFFF, dark: 0xFFFFFF, lightAlpha: 0.66, darkAlpha: 0.06)
  static let cardLine = dynamic(light: 0x000000, dark: 0xFFFFFF, lightAlpha: 0.1, darkAlpha: 0.12)
  static let separator = dynamic(light: 0x3C3C43, dark: 0x545458, lightAlpha: 0.12, darkAlpha: 0.5)
  static let track = dynamic(light: 0x787880, dark: 0x787880, lightAlpha: 0.16, darkAlpha: 0.3)
  static let text = dynamic(light: 0x1D1D1F, dark: 0xF5F5F7)
  static let muted = dynamic(light: 0x6E6E73, dark: 0x98989D)
  static let success = dynamic(light: 0x34C759, dark: 0x30D158)
  static let danger = dynamic(light: 0xFF3B30, dark: 0xFF453A)
  static let rowHover = dynamic(light: 0x000000, dark: 0xFFFFFF, lightAlpha: 0.05, darkAlpha: 0.07)
  static let iconTop = Color(nsColor: NSColor(hex: 0x3A93FF, alpha: 1))
  static let iconBottom = Color(nsColor: NSColor(hex: 0x006BF0, alpha: 1))

  static let radiusInner: CGFloat = 12
  static let radiusRow: CGFloat = 8
  static let radiusTile: CGFloat = 7
  static let radiusQR: CGFloat = 12
  static let iconCornerRatio: CGFloat = 0.225
  static let popoverWidth: CGFloat = 340
  static let qrSide: CGFloat = 112
  static let tileSide: CGFloat = 28
  static let gap: CGFloat = 10
  static let rowBleed: CGFloat = 6
  static let transferListMaxHeight: CGFloat = 320

  static let numbers = Font.system(size: 11, design: .rounded).monospacedDigit()
  static let english = Locale(identifier: "en_US")

  static func fileGradient(_ kind: FileKind) -> [Color] {
    let (top, bottom) = fileColors(kind)
    return [
      Color(nsColor: NSColor(hex: top, alpha: 1)), Color(nsColor: NSColor(hex: bottom, alpha: 1)),
    ]
  }

  private static func fileColors(_ kind: FileKind) -> (UInt32, UInt32) {
    switch kind {
    case .pdf: (0xFF6B5E, 0xFF3B30)
    case .video: (0x5AC8FA, 0x007AFF)
    case .image: (0xFFD60A, 0xFF9F0A)
    case .audio: (0xFF6FA8, 0xFF2D55)
    case .text: (0x64D2FF, 0x30B0C7)
    case .document: (0x7D9BFF, 0x4B5BD6)
    case .archive, .other: (0xA2A2A8, 0x6E6E73)
    }
  }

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
