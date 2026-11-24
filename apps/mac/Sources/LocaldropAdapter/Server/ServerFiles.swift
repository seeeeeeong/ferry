import Foundation

public struct ServerFiles: Equatable {
  public let node: URL
  public let script: URL
  public let webRoot: URL

  public init(node: URL, script: URL, webRoot: URL) {
    self.node = node
    self.script = script
    self.webRoot = webRoot
  }

  public static func locate(
    bundle: Bundle = .main,
    environment: [String: String] = ProcessInfo.processInfo.environment
  ) -> ServerFiles? {
    fromEnvironment(environment) ?? fromBundle(bundle)
  }

  private static func fromEnvironment(_ environment: [String: String]) -> ServerFiles? {
    guard let node = environment["LOCALDROP_NODE"],
      let script = environment["LOCALDROP_SERVER_SCRIPT"],
      let webRoot = environment["LOCALDROP_WEB_ROOT"]
    else {
      return nil
    }
    return ServerFiles(
      node: URL(fileURLWithPath: node),
      script: URL(fileURLWithPath: script),
      webRoot: URL(fileURLWithPath: webRoot))
  }

  private static func fromBundle(_ bundle: Bundle) -> ServerFiles? {
    guard let folder = bundle.resourceURL?.appendingPathComponent("server") else {
      return nil
    }
    let files = ServerFiles(
      node: folder.appendingPathComponent("node"),
      script: folder.appendingPathComponent("localdrop-server.mjs"),
      webRoot: folder.appendingPathComponent("web"))
    return FileManager.default.isExecutableFile(atPath: files.node.path) ? files : nil
  }
}
