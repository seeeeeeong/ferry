import Foundation

public struct JSONLineBuffer {
  private static let newline = UInt8(ascii: "\n")
  private var pending = Data()

  public init() {}

  public mutating func append(_ chunk: Data) -> [Data] {
    pending.append(chunk)
    var lines: [Data] = []
    while let end = pending.firstIndex(of: Self.newline) {
      let line = pending[pending.startIndex..<end]
      if !line.isEmpty {
        lines.append(Data(line))
      }
      pending = Data(pending[pending.index(after: end)...])
    }
    return lines
  }
}
