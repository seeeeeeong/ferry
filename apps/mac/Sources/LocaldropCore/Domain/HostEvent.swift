public enum HostEvent: Equatable {
  case ready(port: Int, receiveDirectory: String)
  case invite(Invite)
  case inviteUnavailable(reason: String)
  case outboxChanged([OutboxItem])
  case filesReceived([TimedFile])
  case downloadFinished(FinishedDownload)
  case textReceived(length: Int)
  case error(message: String)
}

extension HostEvent: Decodable {
  private enum CodingKeys: String, CodingKey {
    case type, port, receiveDirectory, reason, items, files, length, message
  }

  public init(from decoder: Decoder) throws {
    let container = try decoder.container(keyedBy: CodingKeys.self)
    let type = try container.decode(String.self, forKey: .type)
    switch type {
    case "ready":
      self = .ready(
        port: try container.decode(Int.self, forKey: .port),
        receiveDirectory: try container.decode(String.self, forKey: .receiveDirectory))
    case "invite":
      self = .invite(try Invite(from: decoder))
    case "invite-unavailable":
      self = .inviteUnavailable(reason: try container.decode(String.self, forKey: .reason))
    case "outbox-changed":
      self = .outboxChanged(try container.decode([OutboxItem].self, forKey: .items))
    case "files-received":
      self = .filesReceived(try container.decode([TimedFile].self, forKey: .files))
    case "download-finished":
      self = .downloadFinished(try FinishedDownload(from: decoder))
    case "text-received":
      self = .textReceived(length: try container.decode(Int.self, forKey: .length))
    case "error":
      self = .error(message: try container.decode(String.self, forKey: .message))
    default:
      throw DecodingError.dataCorruptedError(
        forKey: .type, in: container, debugDescription: "Unknown event type \(type)")
    }
  }
}
