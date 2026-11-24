import Foundation
import LocaldropCore

public struct UserDefaultsSettingsStore: SettingsStore {
  private enum Key {
    static let receiveDirectory = "receiveDirectory"
    static let inviteTtlMinutes = "inviteTtlMinutes"
  }

  private let defaults: UserDefaults
  private let fallbackDirectory: URL

  public init(defaults: UserDefaults = .standard, fallbackDirectory: URL = Self.downloads) {
    self.defaults = defaults
    self.fallbackDirectory = fallbackDirectory
  }

  public static var downloads: URL {
    FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
      ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Downloads")
  }

  public func load() -> Settings {
    let minutes = defaults.integer(forKey: Key.inviteTtlMinutes)
    return Settings(
      receiveDirectory: defaults.url(forKey: Key.receiveDirectory) ?? fallbackDirectory,
      inviteTtl: minutes > 0 ? InviteTtl(minutes: minutes) : .standard)
  }

  public func save(_ settings: Settings) {
    defaults.set(settings.receiveDirectory, forKey: Key.receiveDirectory)
    defaults.set(settings.inviteTtl.minutes, forKey: Key.inviteTtlMinutes)
  }
}
