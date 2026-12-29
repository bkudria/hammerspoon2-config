import { type After, createDelay } from "../delay"

interface Loan {
  // Puts the text on the clipboard, and what it held back after the delay, unless something else was copied by then
  lend: (text: string) => void
  // Puts back now what would be put back after the delay
  end: () => void
}

interface Means<Contents> {
  seconds: number
  after?: After
  // Goes up with each change to the clipboard
  changeCount: () => number
  read: () => Contents
  // False when the text could not be put on the clipboard
  write: (text: string) => boolean
  putBack: (contents: Contents) => void
}

// Lends the clipboard to one text at a time
export function createLoan<Contents>({ seconds, after, changeCount, read, write, putBack }: Means<Contents>): Loan {
  let current: { contents: Contents; changeCount: number } | null = null
  const delay = createDelay(after)

  const end = (): void => {
    const ended = current
    current = null
    // Something was copied since, and stays
    if (ended?.changeCount === changeCount()) putBack(ended.contents)
  }

  return {
    lend: (text) => {
      // A second text can come before the clipboard is back from the first
      const contents = current?.changeCount === changeCount() ? current.contents : read()
      const before = changeCount()
      const written = write(text)
      // A refused write can still have cleared the clipboard
      if (changeCount() !== before) {
        current = { contents, changeCount: changeCount() }
        delay.start(seconds, end)
      }
      if (!written) throw new Error("the text could not be put on the clipboard")
    },
    end,
  }
}
