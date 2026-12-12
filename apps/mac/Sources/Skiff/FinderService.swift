import AppKit

@MainActor
final class FinderService: NSObject {
  private let send: ([URL]) -> Void

  init(send: @escaping ([URL]) -> Void) {
    self.send = send
  }

  @objc func sendFiles(
    _ pasteboard: NSPasteboard, userData: String, error: AutoreleasingUnsafeMutablePointer<NSString>
  ) {
    let urls =
      pasteboard.readObjects(
        forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] ?? []
    guard !urls.isEmpty else {
      error.pointee = "Choose one or more files to send."
      return
    }
    send(urls)
  }
}
