import { characters, startOf } from "../characters"
import type { App } from "../app"
import { createLoan } from "./loan"
import { isSnippetFile, parseSnippet, type Snippet, wordBreak } from "./snippets"

interface KeyPress {
  characters: string | null
  flags: readonly string[]
  isDelete: boolean
}

// The word being typed, after one more key
export function wordAfter(word: string, { characters: typed, flags, isDelete }: KeyPress): string {
  const shortcut = flags.includes("cmd") || flags.includes("ctrl")
  if (isDelete) return shortcut || flags.includes("alt") ? "" : startOf(word, word.length - 1)
  if (shortcut || !typed || wordBreak.test(typed)) return ""
  return word + typed
}

interface Expander {
  startWord: () => void
  // The snippet that a key press expands, and how many characters of its key are in the app already, as the press itself
  // is kept from it. Null when the press expands nothing.
  press: (key: KeyPress) => { snippet: Snippet; deletions: number } | null
}

// Follows what is typed, and tells when it is the key of a snippet
export function createExpander(snippets: Map<string, Snippet>, isExcepted: () => boolean): Expander {
  let word = ""

  const startWord = (): void => {
    word = ""
  }

  return {
    startWord,
    press: (key) => {
      const inApp = word
      word = wordAfter(inApp, key)
      const snippet = key.isDelete ? undefined : snippets.get(word)
      if (!snippet || isExcepted()) return null
      startWord()
      return { snippet, deletions: characters(inApp).length }
    },
  }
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
  // The shortest key that another starts with is the one that expands
  const shortestFirst = [...snippets.keys()].toSorted((a, b) => a.length - b.length)
  for (const [key, path] of paths) {
    const first = shortestFirst.find((other) => other !== key && key.startsWith(other))
    if (first === undefined) continue
    snippets.delete(key)
    problems.push(`${path}: its key, ${key}, can't be typed, as ${first} expands first`)
  }
  return { snippets, problems }
}

// Long enough for the app in front to have read the clipboard
const restoreDelaySeconds = 0.5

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

function onEvent(event: HSEventTapEvent, { startWord, press }: Expander): boolean | [boolean, HSEventTapEvent[]] {
  try {
    if (event.name !== "keyDown") {
      startWord()
      return hs.eventtap.emit
    }

    const isDelete = event.keyCode === hs.keycodes.map.delete
    const expansion = press({ characters: event.characters, flags: event.flags, isDelete })
    if (!expansion) return hs.eventtap.emit

    const { snippet, deletions } = expansion
    const events = [...repeated(deletions, "delete"), ...keyEvents("v", ["cmd"]), ...repeated(snippet.left, "left")]
    clipboard.lend(snippet.text)
    // Events returned from here reach the app ahead of the next key typed, which events sent any other way may not
    return [hs.eventtap.consume, events]
  } catch (error) {
    console.error(`Typer: a snippet was not expanded: ${error}`)
    startWord()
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
  const { snippets, problems } = collectSnippets(readSnippets(directory))
  const excepted = except.map(({ bundleID }) => bundleID)
  const expander = createExpander(snippets, () => excepted.includes(hs.application.frontmost()?.bundleID ?? ""))

  const { keyDown, leftMouseDown, rightMouseDown, otherMouseDown } = hs.eventtap.eventTypes
  const types = [keyDown, leftMouseDown, rightMouseDown, otherMouseDown].filter((type) => type !== undefined)
  const watcher = hs.eventtap.addWatcher(types, (event) => onEvent(event, expander))
  if (!watcher?.start().isEnabled()) throw new Error("could not watch the keyboard")
  hs.application.on("didActivate", expander.startWord)

  // The delay that puts the clipboard back doesn't outlive the config
  hs.onShutdown = () => clipboard.end()

  console.log(`Typer: ${snippets.size} snippets (${[...snippets.keys()].join(", ")})`)
  for (const problem of problems) console.log(`Typer: left out ${problem}`)
}
