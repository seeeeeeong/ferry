public enum HostCommand: Equatable {
  case offer(path: String)
  case withdraw(id: String)
}

extension HostCommand: Encodable {
  private enum CodingKeys: String, CodingKey {
    case command, path, id
  }

  public func encode(to encoder: Encoder) throws {
    var container = encoder.container(keyedBy: CodingKeys.self)
    switch self {
    case .offer(let path):
      try container.encode("offer", forKey: .command)
      try container.encode(path, forKey: .path)
    case .withdraw(let id):
      try container.encode("withdraw", forKey: .command)
      try container.encode(id, forKey: .id)
    }
  }
}
