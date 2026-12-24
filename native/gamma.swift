// Holds a white point on every screen while it runs, by scaling each screen's own gamma table.
//
// Reads lines of "red green blue seconds" on standard input: each channel's share of full output, from 0 to 1,
// and how long to fade to it from wherever the screens are. At the end of its input, or on SIGTERM or SIGINT,
// it gives the screens back their own tables and exits; macOS does the same for it if it dies.

import CoreGraphics
import Foundation

struct WhitePoint {
  var red = 1.0, green = 1.0, blue = 1.0

  static func + (a: WhitePoint, b: WhitePoint) -> WhitePoint {
    WhitePoint(red: a.red + b.red, green: a.green + b.green, blue: a.blue + b.blue)
  }
  static func - (a: WhitePoint, b: WhitePoint) -> WhitePoint {
    WhitePoint(red: a.red - b.red, green: a.green - b.green, blue: a.blue - b.blue)
  }
  static func * (a: WhitePoint, share: Double) -> WhitePoint {
    WhitePoint(red: a.red * share, green: a.green * share, blue: a.blue * share)
  }
}

struct Fade {
  var from = WhitePoint(), to = WhitePoint()
  var start = Date(), seconds = 0.0

  func at(_ moment: Date) -> WhitePoint {
    guard seconds > 0 else { return to }
    let share = min(1, max(0, moment.timeIntervalSince(start) / seconds))
    return from + (to - from) * share
  }
  func isOver(at moment: Date) -> Bool { moment.timeIntervalSince(start) >= seconds }
}

struct GammaTable {
  var red: [CGGammaValue], green: [CGGammaValue], blue: [CGGammaValue]
}

var fade = Fade()
var ownTables: [CGDirectDisplayID: GammaTable] = [:]
var lastApplied: Date = .distantPast

func log(_ message: String) {
  FileHandle.standardError.write(Data("gamma: \(message)\n".utf8))
}

func onlineDisplays() -> [CGDirectDisplayID] {
  var count: UInt32 = 0
  CGGetOnlineDisplayList(0, nil, &count)
  var displays = [CGDirectDisplayID](repeating: 0, count: Int(count))
  CGGetOnlineDisplayList(count, &displays, &count)
  return Array(displays.prefix(Int(count)))
}

func ownTable(of display: CGDirectDisplayID) -> GammaTable? {
  if let table = ownTables[display] { return table }
  let capacity = CGDisplayGammaTableCapacity(display)
  var red = [CGGammaValue](repeating: 0, count: Int(capacity))
  var green = red, blue = red
  var count: UInt32 = 0
  guard CGGetDisplayTransferByTable(display, capacity, &red, &green, &blue, &count) == .success, count > 0 else {
    log("could not read the gamma table of display \(display)")
    return nil
  }
  let table = GammaTable(
    red: Array(red.prefix(Int(count))), green: Array(green.prefix(Int(count))), blue: Array(blue.prefix(Int(count))))
  ownTables[display] = table
  return table
}

func apply(_ white: WhitePoint) {
  for display in onlineDisplays() {
    guard let table = ownTable(of: display) else { continue }
    let red = table.red.map { $0 * CGGammaValue(white.red) }
    let green = table.green.map { $0 * CGGammaValue(white.green) }
    let blue = table.blue.map { $0 * CGGammaValue(white.blue) }
    let result = CGSetDisplayTransferByTable(display, UInt32(red.count), red, green, blue)
    if result != .success { log("could not set the gamma table of display \(display): \(result.rawValue)") }
  }
  lastApplied = Date()
}

func giveBackAndExit() -> Never {
  CGDisplayRestoreColorSyncSettings()
  exit(0)
}

func parse(_ line: String) -> Fade? {
  let fields = line.split(separator: " ").compactMap { Double($0) }
  guard fields.count == 4, fields[0...2].allSatisfy({ (0...1).contains($0) }), fields[3] >= 0 else { return nil }
  let now = Date()
  return Fade(
    from: fade.at(now), to: WhitePoint(red: fields[0], green: fields[1], blue: fields[2]), start: now,
    seconds: fields[3])
}

// Start from the screens' own tables, whatever another program left on them
CGDisplayRestoreColorSyncSettings()

let signalSources = [SIGTERM, SIGINT].map { signalNumber in
  signal(signalNumber, SIG_IGN)
  let source = DispatchSource.makeSignalSource(signal: signalNumber, queue: .main)
  source.setEventHandler { giveBackAndExit() }
  source.resume()
  return source
}

// A screen that is added, or changes mode, comes back with its own table, which has to be read again
CGDisplayRegisterReconfigurationCallback(
  { _, flags, _ in
    guard !flags.contains(.beginConfigurationFlag) else { return }
    DispatchQueue.main.async {
      ownTables.removeAll()
      CGDisplayRestoreColorSyncSettings()
      apply(fade.at(Date()))
    }
  }, nil)

Thread.detachNewThread {
  while let line = readLine() {
    DispatchQueue.main.async {
      if let next = parse(line) {
        fade = next
        apply(fade.at(Date()))
      } else {
        log("ignored a line that is not \"red green blue seconds\": \(line)")
      }
    }
  }
  DispatchQueue.main.async { giveBackAndExit() }
}

// Steps a fade at the display's pace, and otherwise sets the table again now and then, since macOS can reset it, as on wake
let refreshSeconds = 2.0
Timer.scheduledTimer(withTimeInterval: 1.0 / 60, repeats: true) { _ in
  let now = Date()
  if !fade.isOver(at: lastApplied) || now.timeIntervalSince(lastApplied) >= refreshSeconds { apply(fade.at(now)) }
}

RunLoop.main.run()
