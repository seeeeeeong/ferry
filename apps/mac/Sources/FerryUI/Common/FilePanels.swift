import AppKit

@MainActor
enum FilePanels {
  static func chooseFiles() -> [URL] {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = true
    panel.canChooseDirectories = false
    return run(panel) ? panel.urls : []
  }

  static func chooseFolder() -> URL? {
    let panel = NSOpenPanel()
    panel.canChooseFiles = false
    panel.canChooseDirectories = true
    panel.canCreateDirectories = true
    return run(panel) ? panel.url : nil
  }

  private static func run(_ panel: NSOpenPanel) -> Bool {
    NSApp.activate(ignoringOtherApps: true)
    return panel.runModal() == .OK
  }
}
