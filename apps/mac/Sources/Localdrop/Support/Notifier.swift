import AppKit
import LocaldropCore
import UserNotifications

final class Notifier: NSObject, UNUserNotificationCenterDelegate {
  private static let pathKey = "path"

  private let center: UNUserNotificationCenter?

  override init() {
    center = Bundle.main.bundleIdentifier == nil ? nil : UNUserNotificationCenter.current()
    super.init()
    center?.delegate = self
  }

  func requestPermission() {
    center?.requestAuthorization(options: [.alert, .sound]) { _, _ in }
  }

  func notifyReceived(_ item: ReceivedItem, at url: URL) {
    let content = UNMutableNotificationContent()
    content.title = "Received \(item.name)"
    content.body =
      "\(TransferFormat.bytes(Double(item.size))) · \(TransferFormat.rate(bytes: item.size, elapsedMs: item.elapsedMs))"
    content.userInfo = [Self.pathKey: url.path]
    deliver(content, id: item.id)
  }

  func notifyText(length: Int) {
    let content = UNMutableNotificationContent()
    content.title = "Copied text from your phone"
    content.body = "\(length) characters are on the clipboard"
    deliver(content, id: UUID().uuidString)
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    if let path = response.notification.request.content.userInfo[Self.pathKey] as? String {
      NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: path)])
    }
    completionHandler()
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler([.banner])
  }

  private func deliver(_ content: UNMutableNotificationContent, id: String) {
    center?.add(UNNotificationRequest(identifier: id, content: content, trigger: nil))
  }
}
