import {
  type Clip,
  clipRow,
  isPrivate,
  type Rich,
  richToKeep,
  search,
  searchable,
  type SearchableClip,
  type SourceApp,
  withClip,
} from "./clips"
import { type History, openHistory, randomBytesToOpen, type Reading, statsText } from "./history"
import { showBroken } from "./overlay"
import { drawFrom, fromHex, toHex } from "./vault"

const directory = "~/Library/Application Support/hammerspoon2-config"
const keychainService = "hammerspoon2-config.clipboard"
const rowsShown = 50
// Formatting is encrypted as it is copied, which holds up Hammerspoon 2 for about 35 ms at this length
const richLimit = 1_000_000
// Long enough for the app in front to have the keyboard back once the chooser has closed
const pasteDelaySeconds = 0.1

let history: History | null = null
let chooser: HSChooser | null = null
let unlocking = false
let unlockedSeconds = 0
// The decrypted clips, while the history is unlocked
let unlocked: { clips: SearchableClip[]; richOf: Reading["richOf"]; lockTimer: HSTimer; lockAt: number } | null = null
// The clip last pasted from the history, and the change to the clipboard that pasting it made
let pasted: { clip: Clip; changeCount: number } | null = null

function appInFront(): SourceApp | undefined {
  const app = hs.application.frontmost()
  return app?.bundleID ? { id: app.bundleID, name: app.name ?? app.bundleID } : undefined
}

function keepPrivateKey(name: string, key: Uint8Array): void {
  hs.keychain.set(keychainService, name, toHex(key), { label: "Clipboard history", requireUserPresence: true })
}

function recordCopy(changeCount: number): void {
  if (isPrivate(hs.pasteboard.types())) return
  const text = hs.pasteboard.readString()
  const rich = richToKeep(hs.pasteboard.readHTML(), hs.pasteboard.readRTF(), richLimit)
  // Something else was copied since the types were read, and may be private. It gets an event of its own.
  if (hs.pasteboard.changeCount !== changeCount) return
  if (text === null || !history) return

  // A pasted clip still comes from where it was first copied, with the formatting it had there
  const recorded =
    pasted?.changeCount === changeCount
      ? history.record({ ...pasted.clip, at: Date.now() })
      : history.record({ text, at: Date.now(), app: appInFront() }, rich)
  if (recorded && unlocked) unlocked.clips = withClip(unlocked.clips, recorded)
}

// Forgets the decrypted clips, and closes the chooser that shows them
function lock(): void {
  unlocked?.lockTimer.stop()
  unlocked = null
  chooser?.hide()
}

// Holds the clips until nobody has used them for a while
function keepUnlocked(clips: SearchableClip[], richOf: Reading["richOf"]): void {
  unlocked?.lockTimer.stop()
  unlocked = {
    clips,
    richOf,
    lockTimer: hs.timer.doAfter(unlockedSeconds, lock),
    lockAt: Date.now() + unlockedSeconds * 1000,
  }
}

function used(): void {
  if (unlocked) keepUnlocked(unlocked.clips, unlocked.richOf)
}

async function openAndRecord(): Promise<void> {
  const { stdout } = await hs.task.runAsync("/usr/bin/openssl", ["rand", "-hex", String(randomBytesToOpen)])
  if (!hs.fs.mkdir(directory)) throw new Error(`Could not make ${directory}`)
  history = openHistory(`${directory}/clips.sqlite`, drawFrom(fromHex(stdout.trim())), keepPrivateKey)

  hs.pasteboard.on("change", (changeCount) => {
    try {
      recordCopy(changeCount)
    } catch (error) {
      console.error(`Clipboard history: a copy was not recorded: ${error}`)
    }
  })
  console.log(`Clipboard history: recording, with ${statsText(history.stats())}`)
}

// Records each text that is copied, unless its app marked it as private. Once unlocked, the history stays so until it
// has gone unused for the minutes given, or the Mac locks, sleeps or changes user.
export function startClipboardHistory({ unlockedMinutes }: { unlockedMinutes: number }): void {
  unlockedSeconds = unlockedMinutes * 60
  hs.power.on("screensDidLock", lock)
  hs.power.on("systemWillSleep", lock)
  hs.power.on("sessionDidResignActive", lock)
  openAndRecord().catch((error) => {
    console.error(`Clipboard history failed to start: ${error}`)
    showBroken()
  })
}

function write({ text }: Clip, rich: Rich | null): boolean {
  if (!rich) return hs.pasteboard.writeString(text)
  return hs.pasteboard.writeObjects({
    "public.utf8-plain-text": text,
    ...(rich.html && { "public.html": rich.html }),
    ...(rich.rtf && { "public.rtf": rich.rtf }),
  })
}

function paste(clip: Clip, formatted: boolean): void {
  const rich = formatted && unlocked ? unlocked.richOf(clip) : null
  if (formatted && clip.rich && !rich) console.error("Clipboard history: a clip's formatting could not be read")
  if (!write(clip, rich)) throw new Error("The clip could not be put on the clipboard")
  pasted = { clip, changeCount: hs.pasteboard.changeCount }
  hs.timer.doAfter(pasteDelaySeconds, () => hs.eventtap.keyStroke(["cmd"], "v"))
}

const icons = new Map<string, HSImage | null>()

function iconOf(app: SourceApp): HSImage | undefined {
  if (!icons.has(app.id)) icons.set(app.id, HSImage.fromAppBundle(app.id))
  return icons.get(app.id) ?? undefined
}

function choose(): void {
  const shown = hs.chooser.create()
  shown.placeholder = "Search the clipboard history"
  shown.querySize = 26
  shown.textSize = 18
  shown.subTextSize = 14
  shown.setChoices((query) =>
    search(unlocked?.clips ?? [], query, rowsShown).map((clip) => ({
      ...clipRow(clip),
      image: clip.app && iconOf(clip.app),
    })),
  )
  shown.onQueryChange = used
  shown.onSelect = (row) => {
    if (row) paste(row.clip, hs.eventtap.currentModifiers().includes("shift"))
  }
  shown.onHide = () => {
    chooser = null
    used()
  }
  chooser = shown
  shown.show()
}

// The private key, or null when the user cancels
async function unlock(from: History): Promise<Uint8Array | null> {
  try {
    const key = await hs.keychain.get(keychainService, from.keyName, "show your clipboard history")
    if (key === null) throw new Error("the keychain no longer holds the key to the clipboard history")
    return fromHex(key)
  } catch (error) {
    if ((error as { code?: string }).code === "ECANCELED") return null
    throw error
  }
}

// Shows the history to search and paste from, after Touch ID when it is locked. Closes it when it is open.
export async function toggleClipboardHistory(): Promise<void> {
  if (chooser) {
    chooser.hide()
    return
  }
  if (unlocking) return
  if (!history) throw new Error("the clipboard history is not open")

  // The time is checked too, since a timer can be late
  if (unlocked && Date.now() < unlocked.lockAt) {
    used()
    choose()
    return
  }
  lock()

  unlocking = true
  try {
    const privateKey = await unlock(history)
    if (privateKey === null) return
    const { clips, unreadable, richOf } = history.read(privateKey)
    if (unreadable > 0) console.error(`Clipboard history: ${unreadable} clips could not be read`)
    keepUnlocked(searchable(clips), richOf)
    choose()
  } finally {
    unlocking = false
  }
}
