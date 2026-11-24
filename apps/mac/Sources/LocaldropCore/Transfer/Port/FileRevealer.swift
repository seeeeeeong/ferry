import Foundation

public protocol FileRevealer {
  func reveal(_ file: URL)
  func open(_ folder: URL)
}
