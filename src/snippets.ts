export interface Snippet {
  key: string
  text: string
  // How many characters before the end of the text the cursor goes
  left: number
}

export interface Unusable {
  key: string
  problem: string
}

// What a word can't hold: spaces, the characters of keys such as Tab and the arrows, and what opens a bracket or quote
export const wordBreak = /[\s\p{Cc}\p{Co}([{<"“`]/u

// The characters as they are seen, so that an emoji of several code points counts once, as it does for the Left key
export function characters(text: string): string[] {
  return [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment)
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

// Reads a file as yasnippet does, but turns down what only Emacs can expand
export function parseSnippet(path: string, content: string): Snippet | Unusable {
  const end = content.match(headerEnd)
  const bodyAt = end ? (end.index ?? 0) + end[0].length : 0
  const header = content.slice(0, bodyAt)
  const body = content.slice(bodyAt).replace(/^(?:[^\S\n]*\n)+|\n+$/g, "")

  const key = directive(header, "key") || (path.split("/").at(-1) ?? path)
  if (wordBreak.test(key)) return { key, problem: "its key is not one word" }
  if (!body) return { key, problem: "it has no text" }
  if (directive(header, "type") === "command") return { key, problem: "it runs Lisp, which needs Emacs" }

  const parts = [""]
  let read = 0
  for (const match of body.matchAll(token)) {
    parts.push((parts.pop() ?? "") + body.slice(read, match.index) + (match[1] ?? ""))
    read = match.index + match[0].length
    if (match[1] !== undefined) continue
    if (!cursor.test(match[0]) || parts.length > 1) return { key, problem: "it has fields or Lisp, which needs Emacs" }
    parts.push("")
  }
  parts.push((parts.pop() ?? "") + body.slice(read))

  return { key, text: parts.join(""), left: parts.length > 1 ? characters(parts.at(-1) ?? "").length : 0 }
}
