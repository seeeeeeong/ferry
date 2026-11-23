import Foundation
import LocaldropCore

struct ServerLaunch: Equatable {
  let receiveDirectory: URL
  let inviteTtlMinutes: Int
}

final class ServerProcess {
  var onEvent: (HostEvent) -> Void = { _ in }
  var onExit: (Int32) -> Void = { _ in }

  private let files: ServerFiles
  private var process: Process?
  private var input: FileHandle?
  private var buffer = JSONLineBuffer()

  init(files: ServerFiles) {
    self.files = files
  }

  func start(_ launch: ServerLaunch) throws {
    let process = Process()
    let input = Pipe()
    let output = Pipe()
    process.executableURL = files.node
    process.arguments = arguments(for: launch)
    process.standardInput = input
    process.standardOutput = output
    output.fileHandleForReading.readabilityHandler = { [weak self] handle in
      let data = handle.availableData
      if data.isEmpty {
        handle.readabilityHandler = nil
      }
      DispatchQueue.main.async { self?.consume(data) }
    }
    process.terminationHandler = { [weak self] finished in
      DispatchQueue.main.async { self?.finish(finished) }
    }
    try process.run()
    self.process = process
    self.input = input.fileHandleForWriting
  }

  func send(_ command: HostCommand) {
    guard let input, let line = try? HostCodec.encodeCommand(command) else {
      return
    }
    try? input.write(contentsOf: line)
  }

  func stop() {
    try? input?.close()
    input = nil
    process?.terminate()
  }

  private func arguments(for launch: ServerLaunch) -> [String] {
    [
      files.script.path, "--control",
      "--dir", launch.receiveDirectory.path,
      "--ttl", String(launch.inviteTtlMinutes),
      "--web-root", files.webRoot.path,
    ]
  }

  private func consume(_ data: Data) {
    for line in buffer.append(data) {
      if let event = try? HostCodec.decodeEvent(line) {
        onEvent(event)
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
    onExit(finished.terminationStatus)
  }
}
