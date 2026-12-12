import Foundation

public struct ServerFiles: Equatable {
  public let executable: URL
  public let webRoot: URL

  public init(executable: URL, webRoot: URL) {
    self.executable = executable
    self.webRoot = webRoot
  }

  public static func locate(
    bundle: Bundle = .main,
    environment: [String: String] = ProcessInfo.processInfo.environment
  ) -> ServerFiles? {
    fromEnvironment(environment) ?? fromBundle(bundle)
  }

  private static func fromEnvironment(_ environment: [String: String]) -> ServerFiles? {
    guard let executable = environment["SKIFF_SERVER"],
      let webRoot = environment["SKIFF_WEB_ROOT"]
    else {
      return nil
    }
    return ServerFiles(
      executable: URL(fileURLWithPath: executable), webRoot: URL(fileURLWithPath: webRoot))
  }

  private static func fromBundle(_ bundle: Bundle) -> ServerFiles? {
    guard let folder = bundle.resourceURL?.appendingPathComponent("server") else {
      return nil
    }
    let files = ServerFiles(
      executable: folder.appendingPathComponent("skiff-server"),
      webRoot: folder.appendingPathComponent("web"))
    return FileManager.default.isExecutableFile(atPath: files.executable.path) ? files : nil
  }
}
