import Foundation

@MainActor
public protocol Scheduler {
  func schedule(after delay: TimeInterval, _ work: @escaping @MainActor () -> Void)
}
