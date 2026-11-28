import Foundation

public struct TransferLog: Equatable {
  public static let receivedLimit = 20

  public private(set) var receiving: [IncomingUpload] = []
  public private(set) var sent: [SentFile] = []
  public private(set) var received: [ReceivedFile] = []

  public init() {}

  public var hasEntries: Bool {
    !receiving.isEmpty || !sent.isEmpty || !received.isEmpty
  }

  public mutating func replaceSent(with items: [OutboxItem]) {
    let previous = Dictionary(
      uniqueKeysWithValues: sent.compactMap { file in file.lastDownloadMs.map { (file.id, $0) } })
    sent = items.reversed().map { SentFile(item: $0, lastDownloadMs: previous[$0.id]) }
  }

  public mutating func track(_ upload: IncomingUpload) {
    if let index = receiving.firstIndex(where: { $0.id == upload.id }) {
      receiving[index] = upload
    } else {
      receiving.append(upload)
    }
  }

  public mutating func endUpload(id: String) {
    receiving.removeAll { $0.id == id }
  }

  public mutating func forgetUploads() {
    receiving = []
  }

  public mutating func markDownloaded(_ download: FinishedDownload) {
    sent = sent.map { $0.id == download.id ? $0.downloaded(in: download.file.elapsedMs) : $0 }
  }

  public mutating func prependReceived(
    _ files: [TimedFile], into directory: URL, at now: Date
  ) -> [ReceivedFile] {
    let arrivals = files.map { file in
      ReceivedFile(
        file: file, location: directory.appendingPathComponent(file.name), receivedAt: now)
    }
    received = Array((arrivals + received).prefix(Self.receivedLimit))
    return arrivals
  }
}
