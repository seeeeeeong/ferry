import Foundation

public struct Dashboard: Equatable {
  public private(set) var status = ServerStatus.starting
  public private(set) var invite = InviteStatus.pending
  public private(set) var devices: [Device] = []
  public private(set) var hostUrl: URL?
  public private(set) var transfers = TransferLog()
  public private(set) var lastError: String?

  public init() {}

  public mutating func update(_ newStatus: ServerStatus) {
    status = newStatus
    if case .stopped = newStatus {
      invite = .pending
      devices = []
      hostUrl = nil
      transfers.forgetUploads()
    }
  }

  @discardableResult
  public mutating func apply(_ event: ServerEvent, at now: Date) -> [ReceivedFile] {
    switch event {
    case .ready(let port, let receiveDirectory, let link):
      status = .running(port: port, receiveDirectory: receiveDirectory)
      hostUrl = link
      lastError = nil
    case .invite(let ready):
      invite = .ready(ready)
    case .inviteUnavailable(let reason):
      invite = .unavailable(reason: reason)
    case .devicesChanged(let list):
      devices = list
    case .outboxChanged(let items):
      transfers.replaceSent(with: items)
    case .uploadProgress(let upload):
      transfers.track(upload)
    case .uploadEnded(let id):
      transfers.endUpload(id: id)
    case .filesReceived(let files):
      return receive(files, at: now)
    case .downloadFinished(let download):
      transfers.markDownloaded(download)
    case .textReceived, .imageCopied:
      break
    case .error(let message):
      lastError = message
    }
    return []
  }

  public var soleOnlineDevice: Device? {
    let online = devices.filter(\.isOnline)
    return online.count == 1 ? online.first : nil
  }

  private mutating func receive(_ files: [TimedFile], at now: Date) -> [ReceivedFile] {
    guard case .running(_, let directory) = status else {
      return []
    }
    return transfers.prependReceived(files, into: directory, at: now)
  }
}
