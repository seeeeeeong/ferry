import Foundation

public struct RestartPolicy {
  public let maxRestarts: Int
  public let window: TimeInterval
  private var recentExits: [Date] = []

  public init(maxRestarts: Int = 3, window: TimeInterval = 60) {
    self.maxRestarts = maxRestarts
    self.window = window
  }

  public mutating func shouldRestart(afterExitAt now: Date) -> Bool {
    recentExits = recentExits.filter { now.timeIntervalSince($0) < window } + [now]
    return recentExits.count <= maxRestarts
  }
}
