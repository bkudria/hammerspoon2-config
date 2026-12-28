import { clipRow, isPrivate, search, searchable, type SearchableClip } from "./clips"
import { type History, openHistory, randomBytesToOpen } from "./history"
import { showBroken } from "./overlay"
import { drawFrom, fromHex, toHex } from "./vault"

const directory = "~/Library/Application Support/hammerspoon2-config"
const keychainService = "hammerspoon2-config.clipboard"
const rowsShown = 50
// Long enough for the app in front to have the keyboard back once the chooser has closed
const pasteDelaySeconds = 0.1

let history: History | null = null
let chooser: HSChooser | null = null
let unlocking = false

function keepPrivateKey(name: string, key: Uint8Array): void {
  hs.keychain.set(keychainService, name, toHex(key), { label: "Clipboard history", requireUserPresence: true })
}

function recordCopy(changeCount: number): void {
  if (isPrivate(hs.pasteboard.types())) return
  const text = hs.pasteboard.readString()
  // Something else was copied since the types were read, and may be private. It gets an event of its own.
  if (hs.pasteboard.changeCount !== changeCount) return
  if (text !== null) history?.record(text, Date.now())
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
  console.log("Clipboard history: recording")
}

// Records each text that is copied, unless its app marked it as private
export function startClipboardHistory(): void {
  openAndRecord().catch((error) => {
    console.error(`Clipboard history failed to start: ${error}`)
    showBroken()
  })
}

function paste(text: string): void {
  if (!hs.pasteboard.writeString(text)) throw new Error("The clip could not be put on the clipboard")
  hs.timer.doAfter(pasteDelaySeconds, () => hs.eventtap.keyStroke(["cmd"], "v"))
}

function choose(clips: SearchableClip[]): void {
  const shown = hs.chooser.create()
  shown.placeholder = "Search the clipboard history"
  shown.setChoices((query) => search(clips, query, rowsShown).map(clipRow))
  shown.onSelect = (row) => {
    if (row) paste(row.clip)
  }
  shown.onHide = () => {
    // The clips are decrypted only while they are shown
    clips = []
    chooser = null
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

// Asks for Touch ID, then shows the history to search and paste from. Closes it when it is open.
export async function toggleClipboardHistory(): Promise<void> {
  if (chooser) {
    chooser.hide()
    return
  }
  if (unlocking) return
  if (!history) throw new Error("the clipboard history is not open")

  unlocking = true
  try {
    const privateKey = await unlock(history)
    if (privateKey === null) return
    const { clips, unreadable } = history.read(privateKey)
    if (unreadable > 0) console.error(`Clipboard history: ${unreadable} clips could not be read`)
    choose(searchable(clips))
  } finally {
    unlocking = false
  }
}
