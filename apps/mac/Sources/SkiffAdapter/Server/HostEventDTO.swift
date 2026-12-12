import Foundation
import SkiffCore

struct HostEventDTO: Decodable {
  private enum CodingKeys: String, CodingKey {
    case type, id, name, port, receiveDirectory, reason, items, files, length, message, devices
    case hostUrl
  }

  let event: ServerEvent

  init(from decoder: Decoder) throws {
    let container = try decoder.container(keyedBy: CodingKeys.self)
    let type = try container.decode(String.self, forKey: .type)
    switch type {
    case "ready":
      event = .ready(
        port: try container.decode(Int.self, forKey: .port),
        receiveDirectory: URL(
          fileURLWithPath: try container.decode(String.self, forKey: .receiveDirectory)),
        hostUrl: try container.decodeIfPresent(String.self, forKey: .hostUrl).flatMap(URL.init))
    case "invite":
      event = .invite(try InviteDTO(from: decoder).model)
    case "invite-unavailable":
      event = .inviteUnavailable(reason: try container.decode(String.self, forKey: .reason))
    case "devices-changed":
      event = .devicesChanged(
        try container.decode([DeviceDTO].self, forKey: .devices).map(\.model))
    case "outbox-changed":
      event = .outboxChanged(
        try container.decode([OutboxItemDTO].self, forKey: .items).map(\.model))
    case "upload-progress":
      event = .uploadProgress(try IncomingUploadDTO(from: decoder).model)
    case "upload-ended":
      event = .uploadEnded(id: try container.decode(String.self, forKey: .id))
    case "files-received":
      event = .filesReceived(
        try container.decode([TimedFileDTO].self, forKey: .files).map(\.model))
    case "download-finished":
      event = .downloadFinished(try FinishedDownloadDTO(from: decoder).model)
    case "text-received":
      event = .textReceived(length: try container.decode(Int.self, forKey: .length))
    case "image-copied":
      event = .imageCopied(name: try container.decode(String.self, forKey: .name))
    case "error":
      event = .error(message: try container.decode(String.self, forKey: .message))
    default:
      throw DecodingError.dataCorruptedError(
        forKey: .type, in: container, debugDescription: "Unknown event type \(type)")
    }
  }
}
