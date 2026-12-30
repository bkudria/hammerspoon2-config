import { drawFrom, fromHex, toHex } from "./bytes"
import { type Clip, clipRow, type Rich, richToKeep, type SourceApp } from "./clips"
import { type Copies, createCopies } from "./copies"
import type { History, Reading } from "./history"
import { createUnlocked, type Unlocked } from "./unlocked"

type HistoryFile = typeof import("./history")

declare const require: (path: string) => unknown

const directory = "~/Library/Application Support/hammerspoon2-config"
const keychainService = "hammerspoon2-config.clipboard"
const rowsShown = 50
// Formatting is encrypted as it is copied, which holds up Hammerspoon 2 for about 35 ms at this length
const richLimit = 1_000_000
// Long enough for the app in front to have the keyboard back once the chooser has closed
const pasteDelaySeconds = 0.1

function appInFront(): SourceApp | undefined {
  const app = hs.application.frontmost()
  return app?.bundleID ? { id: app.bundleID, name: app.name ?? app.bundleID } : undefined
}

function keepPrivateKey(name: string, key: Uint8Array): void {
  hs.keychain.set(keychainService, name, toHex(key), { label: "Clipboard history", requireUserPresence: true })
}

function write({ text }: Clip, rich: Rich | null): boolean {
  if (!rich) return hs.pasteboard.writeString(text)
  return hs.pasteboard.writeObjects({
    "public.utf8-plain-text": text,
    ...(rich.html && { "public.html": rich.html }),
    ...(rich.rtf && { "public.rtf": rich.rtf }),
  })
}

const icons = new Map<string, HSImage | null>()

function iconOf(app: SourceApp): HSImage | undefined {
  if (!icons.has(app.id)) icons.set(app.id, HSImage.fromAppBundle(app.id))
  return icons.get(app.id) ?? undefined
}

// The private key, or null when the user cancels
async function privateKeyOf(from: History): Promise<Uint8Array | null> {
  try {
    const key = await hs.keychain.get(keychainService, from.keyName, "show your clipboard history")
    if (key === null) throw new Error("the keychain no longer holds the key to the clipboard history")
    return fromHex(key)
  } catch (error) {
    if ((error as { code?: string }).code === "ECANCELED") return null
    throw error
  }
}

function readAll(from: History, privateKey: Uint8Array): Reading {
  const reading = from.read(privateKey)
  if (reading.unreadable > 0) console.error(`Clipboard history: ${reading.unreadable} clips could not be read`)
  return reading
}

function showChooser(unlocked: Unlocked, paste: Copies["paste"], onHide: () => void): HSChooser {
  const pasteClip = (clip: Clip, formatted: boolean): void => {
    const rich = formatted ? unlocked.richOf(clip) : null
    if (formatted && clip.rich && !rich) console.error("Clipboard history: a clip's formatting could not be read")
    paste(clip, rich)
  }

  const shown = hs.chooser.create()
  shown.placeholder = "Search the clipboard history"
  shown.querySize = 26
  shown.textSize = 18
  shown.subTextSize = 14
  shown.setChoices((query) =>
    unlocked.search(query, rowsShown).map((clip) => ({
      ...clipRow(clip),
      image: clip.app && iconOf(clip.app),
    })),
  )
  shown.onQueryChange = () => unlocked.used()
  shown.onSelect = (row) => {
    // The rows outlive a lock until the chooser is gone
    if (row && unlocked.used()) pasteClip(row.clip, hs.eventtap.currentModifiers().includes("shift"))
  }
  shown.onHide = onHide
  shown.show()
  return shown
}

async function openDatabase({ openHistory, randomBytesToOpen }: HistoryFile): Promise<History> {
  const { stdout } = await hs.task.runAsync("/usr/bin/openssl", ["rand", "-hex", String(randomBytesToOpen)])
  if (!hs.fs.mkdir(directory)) throw new Error(`Could not make ${directory}`)
  return openHistory(`${directory}/clips.sqlite`, drawFrom(fromHex(stdout.trim())), keepPrivateKey)
}

// What records copies in the history, and what shows them while it is unlocked
function partsOf(history: History, unlockedSeconds: number): { copies: Copies; unlocked: Unlocked } {
  const copies = createCopies({
    clipboard: {
      changeCount: () => hs.pasteboard.changeCount,
      types: () => hs.pasteboard.types(),
      readText: () => hs.pasteboard.readString(),
      readRich: () => richToKeep(hs.pasteboard.readHTML(), hs.pasteboard.readRTF(), richLimit),
      write,
    },
    appInFront,
    now: Date.now,
    record: (clip, rich) => {
      const recorded = history.record(clip, rich)
      if (recorded) unlocked.add(recorded)
    },
    paste: {
      seconds: pasteDelaySeconds,
      send: () => hs.eventtap.keyStroke(["cmd"], "v"),
      skip: () => console.log("Clipboard history: a clip was not pasted, as something else was copied first"),
    },
  })
  const unlocked: Unlocked = createUnlocked({
    seconds: unlockedSeconds,
    askForKey: () => privateKeyOf(history),
    read: (key) => readAll(history, key),
    show: (onHide) => showChooser(unlocked, copies.paste, onHide),
    clock: () => hs.timer.absoluteTime(),
    onLock: copies.cancelPaste,
  })
  return { copies, unlocked }
}

// Null until the history is open
let toggle: Unlocked["toggle"] | null = null

// Records each text that is copied, unless its app marked it as private. Once unlocked, the history stays so until it
// has gone unused for the minutes given, or the Mac locks, sleeps or changes user. Ready once it is recording.
export async function startClipboardHistory({ unlockedMinutes }: { unlockedMinutes: number }): Promise<void> {
  // It loads SQLite and TweetNaCl. Required at the top, one that is missing would keep the whole config from loading.
  const historyFile = require("./history") as HistoryFile
  const history = await openDatabase(historyFile)
  const { copies, unlocked } = partsOf(history, unlockedMinutes * 60)

  hs.power.on("screensDidLock", unlocked.lock)
  hs.power.on("systemWillSleep", unlocked.lock)
  hs.power.on("sessionDidResignActive", unlocked.lock)
  hs.pasteboard.on("change", (changeCount) => {
    try {
      copies.changed(changeCount)
    } catch (error) {
      console.error(`Clipboard history: a copy was not recorded: ${error}`)
    }
  })
  toggle = unlocked.toggle
  console.log(`Clipboard history: recording, with ${historyFile.statsText(history.stats())}`)
}

// Shows the history to search and paste from, after Touch ID when it is locked. Closes it when it is open.
export async function toggleClipboardHistory(): Promise<void> {
  if (!toggle) throw new Error("the clipboard history is not open")
  await toggle()
}
