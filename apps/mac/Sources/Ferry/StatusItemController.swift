import AppKit
import FerryAdapter
import FerryUI
import SwiftUI

@MainActor
final class StatusItemController: NSObject, NSWindowDelegate, NSDraggingDestination,
  NSPopoverDelegate
{
  private let statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
  private let popover = NSPopover()
  private let anchor = PopoverAnchorWindow()
  private let model: PopoverViewModel
  private lazy var closer = OutsideClickCloser { [weak self] in
    self?.popover.performClose(nil)
  }

  init(popover model: PopoverViewModel, settings: SettingsViewModel) {
    self.model = model
    super.init()
    configureButton()
    configurePopover(RootView(popover: model, settings: settings))
  }

  func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
    let accepts = !fileURLs(from: sender).isEmpty
    statusItem.button?.highlight(accepts)
    return accepts ? .copy : []
  }

  func draggingExited(_ sender: NSDraggingInfo?) {
    statusItem.button?.highlight(false)
  }

  func popoverDidClose(_ notification: Notification) {
    closer.stop()
    anchor.hide()
  }

  func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
    statusItem.button?.highlight(false)
    let urls = fileURLs(from: sender)
    guard !urls.isEmpty else {
      return false
    }
    send(urls)
    return true
  }

  func send(_ urls: [URL]) {
    model.offerFromMenuBar(urls)
    showPopover()
  }

  private func configureButton() {
    guard let button = statusItem.button else {
      return
    }
    button.image = NSImage(
      systemSymbolName: "arrow.down.to.line.compact", accessibilityDescription: "ferry")
    button.image?.isTemplate = true
    button.target = self
    button.action = #selector(togglePopover)
    button.window?.registerForDraggedTypes([.fileURL])
    button.window?.delegate = self
  }

  private func configurePopover(_ root: RootView) {
    popover.behavior = .applicationDefined
    popover.animates = true
    popover.delegate = self
    let host = NSHostingController(rootView: root)
    host.sizingOptions = .preferredContentSize
    popover.contentViewController = host
  }

  @objc private func togglePopover() {
    if popover.isShown {
      popover.performClose(nil)
      return
    }
    showPopover()
  }

  private func showPopover() {
    guard !popover.isShown, let button = statusItem.button, let target = anchorView(for: button)
    else {
      return
    }
    model.showMain()
    NSApp.activate(ignoringOtherApps: true)
    popover.show(relativeTo: target.bounds, of: target, preferredEdge: .minY)
    closer.start()
  }

  private func anchorView(for button: NSStatusBarButton) -> NSView? {
    guard let window = button.window, let screen = window.screen ?? NSScreen.screens.first else {
      return nil
    }
    let icon = window.convertToScreen(button.convert(button.bounds, to: nil))
    anchor.place(at: PopoverAnchorPlacement.rect(icon: icon, screen: screen.frame))
    return anchor.view
  }

  private func fileURLs(from info: NSDraggingInfo) -> [URL] {
    info.draggingPasteboard.readObjects(
      forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] ?? []
  }
}
