import Foundation

public enum ServerStatus: Equatable {
  case starting
  case running(port: Int, receiveDirectory: URL)
  case stopped(reason: String)
}
