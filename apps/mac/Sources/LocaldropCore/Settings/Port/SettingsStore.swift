public protocol SettingsStore {
  func load() -> Settings
  func save(_ settings: Settings)
}
