import Foundation
import SkiffCore

public struct UserDefaultsSettingsStore: SettingsStore {
  private enum Key {
    static let receiveDirectory = "receiveDirectory"
    static let inviteTtlMinutes = "inviteTtlMinutes"
    static let recordsMeasurements = "recordsMeasurements"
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
      inviteTtl: minutes > 0 ? InviteTtl(minutes: minutes) : .standard,
      recordsMeasurements: defaults.bool(forKey: Key.recordsMeasurements))
  }

  public func save(_ settings: Settings) {
    defaults.set(settings.receiveDirectory, forKey: Key.receiveDirectory)
    defaults.set(settings.inviteTtl.minutes, forKey: Key.inviteTtlMinutes)
    defaults.set(settings.recordsMeasurements, forKey: Key.recordsMeasurements)
  }
}
