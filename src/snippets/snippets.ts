export interface Snippet {
  key: string
  text: string
  // How many characters before the end of the text the cursor goes
  left: number
}

interface Unusable {
  key: string
  problem: string
}

// What a word can't hold: spaces, the characters of keys such as Tab and the arrows, and what opens a bracket or quote
export const wordBreak = /[\s\p{Cc}\p{Co}([{<"“`]/u

const segmenter = new Intl.Segmenter()

// The characters as they are seen, so that an emoji of several code points counts once, as it does for the Left key
export function characters(text: string): string[] {
  return [...segmenter.segment(text)].map(({ segment }) => segment)
}

// Whether yasnippet takes a file for a snippet: not when it is hidden, or a backup of an editor
export function isSnippetFile(path: string): boolean {
  return path.split("/").every((name) => !/^\.|^#.*#$|~$/.test(name))
}

const headerEnd = /^# --\s*?\n/m
const escaped = /\\([\\`"'$}{()])/
const cursor = /\$0|\$\{0\}/
const field = /\$\d|\$\{|`/
const token = new RegExp([escaped, cursor, field].map(({ source }) => `(?:${source})`).join("|"), "g")

function directive(header: string, name: string): string | undefined {
  return header.match(new RegExp(`^# *${name} *:(.*)$`, "m"))?.[1]?.trim()
}

// A header is optional, and the line breaks around the body are not part of it
function splitFile(content: string): { header: string; body: string } {
  const end = content.match(headerEnd)
  const bodyAt = end ? (end.index ?? 0) + end[0].length : 0
  return { header: content.slice(0, bodyAt), body: content.slice(bodyAt).replace(/^(?:[^\S\n]*\n)+|\n+$/g, "") }
}

// The text that a body expands to, and how far from its end the cursor goes, or null when only Emacs can expand it
function expanded(body: string): { text: string; left: number } | null {
  let text = ""
  let cursorAt: number | null = null
  let read = 0
  for (const match of body.matchAll(token)) {
    const [found, literal = ""] = match
    text += body.slice(read, match.index) + literal
    read = match.index + found.length
    if (literal) continue
    if (!cursor.test(found) || cursorAt !== null) return null
    cursorAt = text.length
  }
  text += body.slice(read)
  return { text, left: cursorAt === null ? 0 : characters(text.slice(cursorAt)).length }
}

// When a callback returns more events than this, Hammerspoon 2 posts none of them
const maxEvents = 1000

// Reads a file as yasnippet does, but turns down what only Emacs can expand
export function parseSnippet(path: string, content: string): Snippet | Unusable {
  const { header, body } = splitFile(content.replaceAll("\r\n", "\n"))

  const key = directive(header, "key") || (path.split("/").at(-1) ?? path)
  if (wordBreak.test(key)) return { key, problem: "its key is not one word" }
  if (directive(header, "type") === "command") return { key, problem: "it runs Lisp, which needs Emacs" }

  const expansion = expanded(body)
  if (!expansion) return { key, problem: "it has fields or Lisp, which needs Emacs" }
  const { text, left } = expansion
  if (!text) return { key, problem: "it has no text" }
  // Counted without the last code point, which can be an accent on a letter that is deleted too
  const mostDeletions = characters(key.replace(/.$/u, "")).length
  // A press and a release for each deletion, for cmd+v and for each move to the left
  const events = 2 * (mostDeletions + 1 + left)
  if (events > maxEvents) return { key, problem: `it needs ${events} events, over the limit of ${maxEvents}` }
  return { key, text, left }
}
