import AppKit
import SwiftUI
import WebKit

struct HostWebView: NSViewRepresentable {
  let url: URL
  let bridge: HostBridge

  func makeCoordinator() -> Coordinator {
    Coordinator(bridge: bridge)
  }

  func makeNSView(context: Context) -> DropCatchingWebView {
    let configuration = WKWebViewConfiguration()
    configuration.userContentController.add(context.coordinator, name: "skiff")
    let view = DropCatchingWebView(frame: .zero, configuration: configuration)
    view.setValue(false, forKey: "drawsBackground")
    view.load(URLRequest(url: url))
    context.coordinator.loaded = url
    return view
  }

  func updateNSView(_ view: DropCatchingWebView, context: Context) {
    context.coordinator.bridge = bridge
    guard context.coordinator.loaded != url else {
      return
    }
    context.coordinator.loaded = url
    view.load(URLRequest(url: url))
  }

  static func dismantleNSView(_ view: DropCatchingWebView, coordinator: Coordinator) {
    view.configuration.userContentController.removeScriptMessageHandler(forName: "skiff")
  }

  final class Coordinator: NSObject, WKScriptMessageHandler {
    var bridge: HostBridge
    var loaded: URL?

    init(bridge: HostBridge) {
      self.bridge = bridge
    }

    func userContentController(
      _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
    ) {
      bridge.handle(message.body)
    }
  }
}

final class DropCatchingWebView: WKWebView {
  override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
    let urls =
      sender.draggingPasteboard.readObjects(
        forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] ?? []
    guard !urls.isEmpty else {
      return super.performDragOperation(sender)
    }
    let point = convert(sender.draggingLocation, from: nil)
    let top = isFlipped ? point.y : bounds.height - point.y
    let paths = urls.map(\.path)
    guard let json = try? JSONSerialization.data(withJSONObject: paths),
      let list = String(data: json, encoding: .utf8)
    else {
      return false
    }
    evaluateJavaScript("window.skiffHost?.dropPaths(\(list), \(point.x), \(top))")
    return true
  }
}
