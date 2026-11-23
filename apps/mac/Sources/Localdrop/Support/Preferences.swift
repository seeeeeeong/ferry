import Foundation

final class Preferences {
  static let inviteTtlChoices = [5, 10, 30, 60]

  private enum Key {
    static let receiveDirectory = "receiveDirectory"
    static let inviteTtlMinutes = "inviteTtlMinutes"
  }

  private static let defaultInviteTtlMinutes = 10

  private let defaults: UserDefaults

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
  }

  var receiveDirectory: URL {
    get {
      defaults.url(forKey: Key.receiveDirectory)
        ?? FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
    }
    set { defaults.set(newValue, forKey: Key.receiveDirectory) }
  }

  var inviteTtlMinutes: Int {
    get {
      let stored = defaults.integer(forKey: Key.inviteTtlMinutes)
      return stored > 0 ? stored : Self.defaultInviteTtlMinutes
    }
    set { defaults.set(newValue, forKey: Key.inviteTtlMinutes) }
  }

  var launch: ServerLaunch {
    ServerLaunch(receiveDirectory: receiveDirectory, inviteTtlMinutes: inviteTtlMinutes)
  }
}
