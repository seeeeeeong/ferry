import Foundation
import SkiffCore

public struct SystemClock: Clock {
  public init() {}

  public func now() -> Date {
    Date()
  }
}
