import Foundation

public enum ServerEvent: Equatable {
  case ready(port: Int, receiveDirectory: URL, hostUrl: URL? = nil)
  case invite(Invite)
  case inviteUnavailable(reason: String)
  case devicesChanged([Device])
  case outboxChanged([OutboxItem])
  case uploadProgress(IncomingUpload)
  case uploadEnded(id: String)
  case filesReceived([TimedFile])
  case downloadFinished(FinishedDownload)
  case textReceived(length: Int)
  case imageCopied(name: String)
  case error(message: String)
}
