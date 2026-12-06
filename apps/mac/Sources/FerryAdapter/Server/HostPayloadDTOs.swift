import FerryCore
import Foundation

struct InviteDTO: Decodable {
  let url: String
  let address: String
  let interfaceName: String
  let expiresAt: Date

  var model: Invite {
    Invite(url: url, address: address, interfaceName: interfaceName, expiresAt: expiresAt)
  }
}

struct DeviceDTO: Decodable {
  let id: String
  let name: String
  let kind: String
  let state: String
  let lastSeenAt: Date

  var model: Device {
    Device(
      id: id, name: name, kind: DeviceKind(rawValue: kind) ?? .other, isOnline: state == "online",
      lastSeenAt: lastSeenAt)
  }
}

struct OutboxItemDTO: Decodable {
  let id: String
  let name: String
  let size: Int
  let offeredAt: Date

  var model: OutboxItem {
    OutboxItem(id: id, name: name, size: size, offeredAt: offeredAt)
  }
}

struct TimedFileDTO: Decodable {
  let name: String
  let size: Int
  let elapsedMs: Double

  var model: TimedFile {
    TimedFile(name: name, size: size, elapsedMs: elapsedMs)
  }
}

struct FinishedDownloadDTO: Decodable {
  let id: String
  let name: String
  let size: Int
  let elapsedMs: Double

  var model: FinishedDownload {
    FinishedDownload(id: id, file: TimedFile(name: name, size: size, elapsedMs: elapsedMs))
  }
}

struct IncomingUploadDTO: Decodable {
  let id: String
  let name: String
  let receivedBytes: Int
  let totalBytes: Int

  var model: IncomingUpload {
    IncomingUpload(id: id, name: name, receivedBytes: receivedBytes, totalBytes: totalBytes)
  }
}
