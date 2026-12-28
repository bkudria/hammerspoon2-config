export interface Clip {
  text: string
  // When it was copied, in milliseconds
  at: number
}

export interface SearchableClip extends Clip {
  lowercase: string
}

// The clips newest first, each text once, at the time it was last copied
export function searchable(clips: Clip[]): SearchableClip[] {
  const latest = new Map<string, number>()
  for (const { text, at } of clips) latest.set(text, Math.max(at, latest.get(text) ?? at))
  return [...latest]
    .map(([text, at]) => ({ text, at, lowercase: text.toLowerCase() }))
    .sort((a, b) => b.at - a.at)
}

// The newest clips that hold every word of the query, inside a longer word or not
export function search(clips: SearchableClip[], query: string, limit: number): Clip[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const found: Clip[] = []
  for (const { text, at, lowercase } of clips) {
    if (found.length === limit) break
    if (words.every((word) => lowercase.includes(word))) found.push({ text, at })
  }
  return found
}
