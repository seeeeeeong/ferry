import SwiftUI

public struct RootView: View {
  @ObservedObject private var popover: PopoverViewModel
  private let settings: SettingsViewModel

  public init(popover: PopoverViewModel, settings: SettingsViewModel) {
    self.popover = popover
    self.settings = settings
  }

  public var body: some View {
    Group {
      switch popover.page {
      case .main:
        MainPage(model: popover)
      case .settings:
        SettingsPage(model: settings, onBack: popover.showMain)
      }
    }
    .padding(12)
    .frame(width: Tokens.popoverWidth)
    .foregroundStyle(Tokens.text)
    .background(Tokens.popoverBackground)
  }
}
