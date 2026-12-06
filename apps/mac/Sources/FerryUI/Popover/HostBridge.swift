import Foundation

struct HostBridge {
  var onResize: (CGFloat) -> Void
  var onPickFiles: (String?) -> Void
  var onOfferPaths: ([URL], String?) -> Void
  var onReveal: (String) -> Void
  var onChangeFolder: () -> Void

  func handle(_ body: Any) {
    guard let message = body as? [String: Any], let type = message["type"] as? String else {
      return
    }
    let target = message["target"] as? String
    switch type {
    case "resize":
      (message["height"] as? Double).map { onResize(CGFloat($0)) }
    case "pick-files":
      onPickFiles(target)
    case "offer-paths":
      let paths = message["paths"] as? [String] ?? []
      onOfferPaths(paths.map { URL(fileURLWithPath: $0) }, target)
    case "reveal":
      (message["name"] as? String).map(onReveal)
    case "change-folder":
      onChangeFolder()
    default:
      break
    }
  }
}
