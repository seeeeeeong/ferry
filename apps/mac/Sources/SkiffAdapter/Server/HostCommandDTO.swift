import SkiffCore

struct HostCommandDTO: Encodable {
  private enum CodingKeys: String, CodingKey {
    case command, path, id, target, name
  }

  let command: ServerCommand

  func encode(to encoder: Encoder) throws {
    var container = encoder.container(keyedBy: CodingKeys.self)
    switch command {
    case .offer(let path, let target):
      try container.encode("offer", forKey: .command)
      try container.encode(path, forKey: .path)
      try container.encodeIfPresent(target, forKey: .target)
    case .withdraw(let id):
      try container.encode("withdraw", forKey: .command)
      try container.encode(id, forKey: .id)
    case .approve(let id):
      try container.encode("approve", forKey: .command)
      try container.encode(id, forKey: .id)
    case .decline(let id):
      try container.encode("decline", forKey: .command)
      try container.encode(id, forKey: .id)
    case .forget(let id):
      try container.encode("forget", forKey: .command)
      try container.encode(id, forKey: .id)
    case .rename(let id, let name):
      try container.encode("rename", forKey: .command)
      try container.encode(id, forKey: .id)
      try container.encode(name, forKey: .name)
    case .reveal(let name):
      try container.encode("reveal", forKey: .command)
      try container.encode(name, forKey: .name)
    }
  }
}
