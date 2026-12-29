import type { App } from "../app"
import { createLoan } from "./loan"
import { characters, isSnippetFile, parseSnippet, type Snippet, wordBreak } from "./snippets"

interface KeyPress {
  characters: string | null
  flags: readonly string[]
  isDelete: boolean
}

// The word being typed, after one more key
export function wordAfter(word: string, { characters: typed, flags, isDelete }: KeyPress): string {
  const shortcut = flags.includes("cmd") || flags.includes("ctrl")
  if (isDelete) return shortcut || flags.includes("alt") ? "" : characters(word).slice(0, -1).join("")
  if (shortcut || !typed || wordBreak.test(typed)) return ""
  return word + typed
}

export function collectSnippets(files: { path: string; content: string | null }[]): {
  snippets: Map<string, Snippet>
  problems: string[]
} {
  const snippets = new Map<string, Snippet>()
  const paths = new Map<string, string>()
  const problems: string[] = []
  for (const { path, content } of files) {
    if (content === null) {
      problems.push(`${path}: it could not be read`)
      continue
    }
    const snippet = parseSnippet(path, content)
    if ("problem" in snippet) problems.push(`${path}: ${snippet.problem}`)
    else if (snippets.has(snippet.key)) problems.push(`${path}: its key, ${snippet.key}, is already taken`)
    else {
      snippets.set(snippet.key, snippet)
      paths.set(snippet.key, path)
    }
  }
  const keys = [...snippets.keys()]
  for (const [key, path] of paths) {
    const first = keys.find((other) => other !== key && key.startsWith(other))
    if (first === undefined) continue
    snippets.delete(key)
    problems.push(`${path}: its key, ${key}, can't be typed, as ${first} expands first`)
  }
  return { snippets, problems }
}

// Long enough for the app in front to have read the clipboard
const restoreDelaySeconds = 0.5

let snippets = new Map<string, Snippet>()
let leftTo: readonly string[] = []
let word = ""

function clipboardItems(): Record<string, Uint8Array>[] {
  // The dynamic types only repeat the others, under names that no app asks for
  return hs.pasteboard.readItems({ types: hs.pasteboard.types().filter((type) => !type.startsWith("dyn.")) })
}

// Keeps what is written out of clipboard histories, this config's own among them
const transient = { "org.nspasteboard.TransientType": "" }

const clipboard = createLoan({
  seconds: restoreDelaySeconds,
  changeCount: () => hs.pasteboard.changeCount,
  read: clipboardItems,
  write: (text) => hs.pasteboard.writeObjects({ "public.utf8-plain-text": text, ...transient }),
  putBack: ([first, ...rest]) => {
    if (!first) hs.pasteboard.clear()
    else if (!hs.pasteboard.writeItems([{ ...first, ...transient }, ...rest])) {
      console.error("Typer: the clipboard could not be put back")
    }
  },
})

function keyEvents(key: string, mods: string[] = []): HSEventTapEvent[] {
  return [true, false].map((isDown) => {
    const event = hs.eventtap.makeKeyEvent(key, isDown, mods)
    if (!event) throw new Error(`there is no key ${key}`)
    return event
  })
}

function repeated(count: number, key: string): HSEventTapEvent[] {
  return Array.from({ length: count }, () => keyEvents(key)).flat()
}

function onEvent(event: HSEventTapEvent): boolean | [boolean, HSEventTapEvent[]] {
  try {
    if (event.name !== "keyDown") {
      word = ""
      return hs.eventtap.emit
    }

    const isDelete = event.keyCode === hs.keycodes.map.delete
    word = wordAfter(word, { characters: event.characters, flags: event.flags, isDelete })
    const snippet = isDelete ? undefined : snippets.get(word)
    if (!snippet || leftTo.includes(hs.application.frontmost()?.bundleID ?? "")) return hs.eventtap.emit

    word = ""
    const events = [
      ...repeated(snippet.deletions, "delete"),
      ...keyEvents("v", ["cmd"]),
      ...repeated(snippet.left, "left"),
    ]
    clipboard.lend(snippet.text)
    // Events returned from here reach the app ahead of the next key typed, which events sent any other way may not
    return [hs.eventtap.consume, events]
  } catch (error) {
    console.error(`Typer: a snippet was not expanded: ${error}`)
    word = ""
    return hs.eventtap.emit
  }
}

function readSnippets(directory: string): { path: string; content: string | null }[] {
  const paths = hs.fs.listRecursive(directory)
  if (!paths) throw new Error(`could not list ${directory}`)
  return paths
    .filter((path) => isSnippetFile(path) && !hs.fs.isDirectory(`${directory}/${path}`))
    .map((path) => ({ path, content: hs.fs.read(`${directory}/${path}`) }))
}

// Replaces the key of a snippet with its text as soon as it is typed, in every app but those given. The snippets are
// the plain ones among the yasnippet files in the directory, read once.
export function startTyper({ directory, except }: { directory: string; except: App[] }): void {
  const collected = collectSnippets(readSnippets(directory))
  snippets = collected.snippets
  leftTo = except.map(({ bundleID }) => bundleID)

  const { keyDown, leftMouseDown, rightMouseDown, otherMouseDown } = hs.eventtap.eventTypes
  const types = [keyDown, leftMouseDown, rightMouseDown, otherMouseDown].filter((type) => type !== undefined)
  if (!hs.eventtap.addWatcher(types, onEvent)?.start().isEnabled()) throw new Error("could not watch the keyboard")
  hs.application.on("didActivate", () => {
    word = ""
  })

  // The delay that puts the clipboard back doesn't outlive the config
  hs.onShutdown = () => clipboard.end()

  console.log(`Typer: ${snippets.size} snippets (${[...snippets.keys()].join(", ")})`)
  for (const problem of collected.problems) console.log(`Typer: left out ${problem}`)
}
