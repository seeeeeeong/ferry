public protocol TransferNotifier {
  func notifyReceived(_ file: ReceivedFile)
  func notifyText(length: Int)
  func notifyImage(name: String)
  func notifySaved(file: String, by device: String)
}
