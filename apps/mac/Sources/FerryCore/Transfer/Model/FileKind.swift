import Foundation

public enum FileKind: Equatable, CaseIterable {
  case pdf
  case archive
  case video
  case image
  case audio
  case text
  case document
  case other

  private static let extensions: [FileKind: Set<String>] = [
    .pdf: ["pdf"],
    .archive: ["zip", "rar", "7z", "tar", "gz", "tgz", "dmg"],
    .video: ["mov", "mp4", "m4v", "webm", "avi", "mkv"],
    .image: ["heic", "heif", "jpg", "jpeg", "png", "gif", "webp", "tiff", "svg"],
    .audio: ["mp3", "m4a", "wav", "aac", "flac"],
    .text: ["txt", "md", "markdown", "csv", "json", "log"],
    .document: ["doc", "docx", "pages", "key", "ppt", "pptx", "xls", "xlsx", "numbers"],
  ]

  public init(fileName: String) {
    guard let dot = fileName.lastIndex(of: "."), dot != fileName.startIndex else {
      self = .other
      return
    }
    let fileExtension = fileName[fileName.index(after: dot)...].lowercased()
    self = Self.extensions.first { $0.value.contains(fileExtension) }?.key ?? .other
  }
}
