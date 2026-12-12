import Foundation

public enum MeasurementFiles {
  public static var folder: URL {
    FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("skiff/bench", isDirectory: true)
  }

  public static func log(for day: Date) -> URL {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.dateFormat = "yyyy-MM-dd"
    return folder.appendingPathComponent("\(formatter.string(from: day)).csv")
  }
}
