import Foundation
import LocaldropCore

@MainActor
public struct MainQueueScheduler: Scheduler {
  public init() {}

  public func schedule(after delay: TimeInterval, _ work: @escaping @MainActor () -> Void) {
    DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
      MainActor.assumeIsolated(work)
    }
  }
}
