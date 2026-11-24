import Foundation

public enum TransferFormat {
  private static let units = ["B", "KB", "MB", "GB", "TB"]
  private static let step = 1000.0
  private static let maxBadgeLength = 4
  private static let fallbackBadge = "FILE"
  private static let justNowSeconds: TimeInterval = 60
  private static let relative: RelativeDateTimeFormatter = {
    let formatter = RelativeDateTimeFormatter()
    formatter.locale = Locale(identifier: "en_US")
    formatter.unitsStyle = .short
    return formatter
  }()

  public static func bytes(_ count: Double) -> String {
    var value = count
    var unit = 0
    while value >= step && unit < units.count - 1 {
      value /= step
      unit += 1
    }
    let digits = unit == 0 || value >= 100 ? 0 : 1
    return "\(String(format: "%.\(digits)f", value)) \(units[unit])"
  }

  public static func rate(bytes count: Int, elapsedMs: Double) -> String {
    elapsedMs > 0 ? "\(bytes(Double(count) * 1000 / elapsedMs))/s" : "-"
  }

  public static func summary(of file: TimedFile) -> String {
    "\(bytes(Double(file.size))) · \(rate(bytes: file.size, elapsedMs: file.elapsedMs))"
  }

  public static func badge(for fileName: String) -> String {
    guard let dot = fileName.lastIndex(of: "."), dot != fileName.startIndex else {
      return fallbackBadge
    }
    let fileExtension = fileName[fileName.index(after: dot)...]
    return fileExtension.isEmpty
      ? fallbackBadge : String(fileExtension.prefix(maxBadgeLength)).uppercased()
  }

  public static func age(of date: Date, now: Date) -> String {
    now.timeIntervalSince(date) < justNowSeconds
      ? "just now" : relative.localizedString(for: date, relativeTo: now)
  }
}
