import Foundation

public enum ServerStatus: Equatable {
  case starting
  case running(port: Int, receiveDirectory: String)
  case stopped(reason: String)
}

public struct SentItem: Equatable, Identifiable {
  public let id: String
  public let name: String
  public let size: Int
  public let lastDownloadMs: Double?
}

public struct ReceivedItem: Equatable, Identifiable {
  public let id: String
  public let name: String
  public let size: Int
  public let elapsedMs: Double
  public let receivedAt: Date
}

public struct AppState: Equatable {
  public static let receivedLimit = 20

  public private(set) var server: ServerStatus = .starting
  public private(set) var invite: Invite?
  public private(set) var unavailableReason: String?
  public private(set) var sent: [SentItem] = []
  public private(set) var received: [ReceivedItem] = []
  public private(set) var lastError: String?

  public init() {}

  public mutating func apply(_ event: HostEvent, at now: Date) {
    switch event {
    case .ready(let port, let receiveDirectory):
      server = .running(port: port, receiveDirectory: receiveDirectory)
      lastError = nil
    case .invite(let newInvite):
      invite = newInvite
      unavailableReason = nil
    case .inviteUnavailable(let reason):
      invite = nil
      unavailableReason = reason
    case .outboxChanged(let items):
      replaceSent(with: items)
    case .filesReceived(let files):
      prependReceived(files, at: now)
    case .downloadFinished(let download):
      markDownloaded(download)
    case .textReceived:
      break
    case .error(let message):
      lastError = message
    }
  }

  public mutating func serverStopped(reason: String) {
    server = .stopped(reason: reason)
    invite = nil
  }

  public mutating func serverStarting() {
    server = .starting
  }

  private mutating func replaceSent(with items: [OutboxItem]) {
    let previous = Dictionary(uniqueKeysWithValues: sent.map { ($0.id, $0) })
    sent = items.reversed().map { item in
      SentItem(
        id: item.id, name: item.name, size: item.size,
        lastDownloadMs: previous[item.id]?.lastDownloadMs)
    }
  }

  private mutating func markDownloaded(_ download: FinishedDownload) {
    sent = sent.map { item in
      item.id == download.id
        ? SentItem(
          id: item.id, name: item.name, size: item.size, lastDownloadMs: download.elapsedMs)
        : item
    }
  }

  private mutating func prependReceived(_ files: [TimedFile], at now: Date) {
    let items = files.enumerated().map { index, file in
      ReceivedItem(
        id: "\(now.timeIntervalSince1970)-\(index)-\(file.name)", name: file.name,
        size: file.size, elapsedMs: file.elapsedMs, receivedAt: now)
    }
    received = Array((items + received).prefix(Self.receivedLimit))
  }
}
