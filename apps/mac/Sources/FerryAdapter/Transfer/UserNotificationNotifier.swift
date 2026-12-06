import FerryCore
import Foundation
import UserNotifications

public final class UserNotificationNotifier: NSObject, TransferNotifier,
  UNUserNotificationCenterDelegate
{
  private static let pathKey = "path"

  private let center: UNUserNotificationCenter?
  private let revealer: FileRevealer

  public init(revealer: FileRevealer, bundle: Bundle = .main) {
    center = bundle.bundleIdentifier == nil ? nil : UNUserNotificationCenter.current()
    self.revealer = revealer
    super.init()
    center?.delegate = self
  }

  public func requestPermission() {
    center?.requestAuthorization(options: [.alert, .sound]) { _, _ in }
  }

  public func notifyReceived(_ file: ReceivedFile) {
    let content = UNMutableNotificationContent()
    content.title = "Received \(file.name)"
    content.body = TransferFormat.summary(of: file.file)
    content.userInfo = [Self.pathKey: file.location.path]
    deliver(content, id: file.id)
  }

  public func notifyText(length: Int) {
    let content = UNMutableNotificationContent()
    content.title = "Copied text from your phone"
    content.body = "\(length) characters are on the clipboard"
    deliver(content, id: UUID().uuidString)
  }

  public func notifyImage(name: String) {
    let content = UNMutableNotificationContent()
    content.title = "Copied an image from your phone"
    content.body = "\(name) is on the clipboard"
    deliver(content, id: UUID().uuidString)
  }

  public func notifySaved(file: String, by device: String) {
    let content = UNMutableNotificationContent()
    content.title = "\(device) saved \(file)"
    content.body = "The phone downloaded the file you sent."
    deliver(content, id: UUID().uuidString)
  }

  public func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    if let path = response.notification.request.content.userInfo[Self.pathKey] as? String {
      revealer.reveal(URL(fileURLWithPath: path))
    }
    completionHandler()
  }

  public func userNotificationCenter(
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
