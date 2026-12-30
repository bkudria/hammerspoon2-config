const segmenter = new Intl.Segmenter()

// The characters as they are seen, so that an emoji of several code points counts once, as it does for the Left key
export function characters(text: string): string[] {
  return [...segmenter.segment(text)].map(({ segment }) => segment)
}

// The start of a text, of at most this length, without a part of the character that it would end in
export function startOf(text: string, length: number): string {
  return text.slice(0, segmenter.segment(text).containing(length)?.index)
}
