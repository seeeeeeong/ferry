import AppKit
import LocaldropCore

public struct WorkspaceFileRevealer: FileRevealer {
  public init() {}

  public func reveal(_ file: URL) {
    NSWorkspace.shared.activateFileViewerSelecting([file])
  }

  public func open(_ folder: URL) {
    NSWorkspace.shared.open(folder)
  }
}
