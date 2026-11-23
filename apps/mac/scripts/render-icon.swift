import AppKit

let side: CGFloat = 1024
let output = CommandLine.arguments[1]

let image = NSImage(size: NSSize(width: side, height: side), flipped: false) { rect in
  let inset = rect.insetBy(dx: 100, dy: 100)
  let tile = NSBezierPath(roundedRect: inset, xRadius: 185, yRadius: 185)
  NSGradient(
    starting: NSColor(srgbRed: 0.20, green: 0.56, blue: 1, alpha: 1),
    ending: NSColor(srgbRed: 0, green: 0.42, blue: 0.94, alpha: 1))?
    .draw(in: tile, angle: -90)
  let arrow = NSBezierPath()
  arrow.lineWidth = 64
  arrow.lineCapStyle = .round
  arrow.lineJoinStyle = .round
  arrow.move(to: NSPoint(x: 512, y: 720))
  arrow.line(to: NSPoint(x: 512, y: 380))
  arrow.move(to: NSPoint(x: 372, y: 500))
  arrow.line(to: NSPoint(x: 512, y: 360))
  arrow.line(to: NSPoint(x: 652, y: 500))
  arrow.move(to: NSPoint(x: 340, y: 280))
  arrow.line(to: NSPoint(x: 684, y: 280))
  NSColor.white.setStroke()
  arrow.stroke()
  return true
}

guard let tiff = image.tiffRepresentation,
  let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])
else {
  exit(1)
}
try png.write(to: URL(fileURLWithPath: output))
