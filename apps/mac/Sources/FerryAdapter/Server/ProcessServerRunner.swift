import FerryCore
import Foundation

public enum ProcessServerRunnerError: LocalizedError {
  case missingServer

  public var errorDescription: String? {
    "The bundled server is missing. Rebuild the app."
  }
}

@MainActor
public final class ProcessServerRunner: ServerRunner {
  private let files: ServerFiles?
  private var process: Process?
  private var input: FileHandle?
  private var buffer = JSONLineBuffer()
  private weak var handler: ServerRunnerHandler?

  public init(files: ServerFiles?) {
    self.files = files
  }

  public var isRunning: Bool {
    process?.isRunning ?? false
  }

  public func start(_ settings: Settings, handler: ServerRunnerHandler) throws {
    guard let files else {
      throw ProcessServerRunnerError.missingServer
    }
    let process = Process()
    let input = Pipe()
    let output = Pipe()
    process.executableURL = files.node
    process.arguments = Self.arguments(files: files, settings: settings)
    process.standardInput = input
    process.standardOutput = output
    watch(output.fileHandleForReading)
    process.terminationHandler = { [weak self] finished in
      DispatchQueue.main.async { MainActor.assumeIsolated { self?.finish(finished) } }
    }
    try process.run()
    self.process = process
    self.input = input.fileHandleForWriting
    self.handler = handler
  }

  public func send(_ command: ServerCommand) {
    guard let input, let line = try? HostCodec.encodeCommand(command) else {
      return
    }
    try? input.write(contentsOf: line)
  }

  public func stop() {
    try? input?.close()
    input = nil
    process?.terminate()
  }

  public static func arguments(
    files: ServerFiles, settings: Settings, today: Date = Date()
  ) -> [String] {
    let bench =
      settings.recordsMeasurements ? ["--bench", MeasurementFiles.log(for: today).path] : []
    return [
      files.script.path, "--control",
      "--dir", settings.receiveDirectory.path,
      "--ttl", String(settings.inviteTtl.minutes),
      "--web-root", files.webRoot.path,
    ] + bench
  }

  private func watch(_ output: FileHandle) {
    output.readabilityHandler = { [weak self] handle in
      let data = handle.availableData
      if data.isEmpty {
        handle.readabilityHandler = nil
      }
      DispatchQueue.main.async { MainActor.assumeIsolated { self?.consume(data) } }
    }
  }

  private func consume(_ data: Data) {
    for line in buffer.append(data) {
      if let event = try? HostCodec.decodeEvent(line) {
        handler?.serverEmitted(event)
      }
    }
  }

  private func finish(_ finished: Process) {
    guard finished === process else {
      return
    }
    process = nil
    input = nil
    buffer = JSONLineBuffer()
    handler?.serverExited(status: finished.terminationStatus)
  }
}
