import Foundation
import LocaldropCore

public enum HostCodec {
  private static let fractional: ISO8601DateFormatter = {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter
  }()

  private static let whole = ISO8601DateFormatter()

  private static let decoder: JSONDecoder = {
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .custom { decoder in
      let container = try decoder.singleValueContainer()
      let text = try container.decode(String.self)
      guard let date = fractional.date(from: text) ?? whole.date(from: text) else {
        throw DecodingError.dataCorruptedError(
          in: container, debugDescription: "Not an ISO 8601 date: \(text)")
      }
      return date
    }
    return decoder
  }()

  public static func decodeEvent(_ line: Data) throws -> ServerEvent {
    try decoder.decode(HostEventDTO.self, from: line).event
  }

  public static func encodeCommand(_ command: ServerCommand) throws -> Data {
    var line = try JSONEncoder().encode(HostCommandDTO(command: command))
    line.append(UInt8(ascii: "\n"))
    return line
  }
}
