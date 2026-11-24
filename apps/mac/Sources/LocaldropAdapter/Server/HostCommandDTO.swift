import LocaldropCore

struct HostCommandDTO: Encodable {
  private enum CodingKeys: String, CodingKey {
    case command, path, id
  }

  let command: ServerCommand

  func encode(to encoder: Encoder) throws {
    var container = encoder.container(keyedBy: CodingKeys.self)
    switch command {
    case .offer(let path):
      try container.encode("offer", forKey: .command)
      try container.encode(path, forKey: .path)
    case .withdraw(let id):
      try container.encode("withdraw", forKey: .command)
      try container.encode(id, forKey: .id)
    }
  }
}
