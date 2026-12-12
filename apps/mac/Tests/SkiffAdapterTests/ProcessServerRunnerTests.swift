import Foundation
import SkiffAdapter
import SkiffCore
import XCTest

@MainActor
final class ProcessServerRunnerTests: XCTestCase {
  private static let script = """
    #!/bin/sh
    printf '{"type":"ready","port":7,"receiveDirectory":"%s"}\\n' "$3"
    while read -r line; do
      printf '{"type":"error","message":"got %s"}\\n' "$(printf '%s' "$line" | wc -c | tr -d ' ')"
    done
    exit 3
    """

  private final class Recorder: ServerRunnerHandler {
    var events: [ServerEvent] = []
    var exitStatus: Int32?
    var onEvent: () -> Void = {}
    var onExit: () -> Void = {}

    func serverEmitted(_ event: ServerEvent) {
      events.append(event)
      onEvent()
    }

    func serverExited(status: Int32) {
      exitStatus = status
      onExit()
    }
  }

  private func makeRunner() throws -> ProcessServerRunner {
    let folder = FileManager.default.temporaryDirectory
      .appendingPathComponent("skiff-runner-\(UUID().uuidString)")
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let script = folder.appendingPathComponent("server.sh")
    try Self.script.write(to: script, atomically: true, encoding: .utf8)
    try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: script.path)
    addTeardownBlock { try? FileManager.default.removeItem(at: folder) }
    return ProcessServerRunner(
      files: ServerFiles(executable: script, webRoot: folder))
  }

  private func wait(for recorder: Recorder, events count: Int) async {
    let arrived = expectation(description: "\(count) events")
    recorder.onEvent = { if recorder.events.count == count { arrived.fulfill() } }
    await fulfillment(of: [arrived], timeout: 5)
  }

  func testRelaysEventsAndCommandsUntilStopped() async throws {
    let runner = try makeRunner()
    let recorder = Recorder()
    let settings = Settings(
      receiveDirectory: URL(fileURLWithPath: "/tmp/drop"), inviteTtl: .standard)

    try runner.start(settings, handler: recorder)
    await wait(for: recorder, events: 1)
    runner.send(.withdraw(id: "x"))
    await wait(for: recorder, events: 2)

    let exited = expectation(description: "exit")
    recorder.onExit = { exited.fulfill() }
    runner.stop()
    await fulfillment(of: [exited], timeout: 5)

    XCTAssertEqual(
      recorder.events.first, .ready(port: 7, receiveDirectory: URL(fileURLWithPath: "/tmp/drop")))
    XCTAssertEqual(recorder.events.last, .error(message: "got 31"))
    XCTAssertNotNil(recorder.exitStatus)
    XCTAssertFalse(runner.isRunning)
  }

  func testAddsTheDailyMeasurementLogOnlyWhenRecording() {
    let files = ServerFiles(
      executable: URL(fileURLWithPath: "/skiff-server"), webRoot: URL(fileURLWithPath: "/web"))
    var settings = Settings(receiveDirectory: URL(fileURLWithPath: "/tmp"), inviteTtl: .standard)
    let day = Date(timeIntervalSince1970: 1_795_500_000)

    XCTAssertFalse(
      ProcessServerRunner.arguments(files: files, settings: settings, today: day)
        .contains("--bench"))
    settings.recordsMeasurements = true
    let arguments = ProcessServerRunner.arguments(files: files, settings: settings, today: day)

    XCTAssertEqual(arguments.suffix(2).first, "--bench")
    XCTAssertEqual(arguments.last, MeasurementFiles.log(for: day).path)
    XCTAssertTrue(arguments.last?.hasSuffix("skiff/bench/2026-11-24.csv") ?? false)
  }

  func testRefusesToStartWithoutAServer() {
    let settings = Settings(receiveDirectory: URL(fileURLWithPath: "/tmp"), inviteTtl: .standard)

    XCTAssertThrowsError(try ProcessServerRunner(files: nil).start(settings, handler: Recorder()))
  }
}
