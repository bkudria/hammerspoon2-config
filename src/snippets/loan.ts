import { countAfterWrite } from "../clipboard/writes"
import { type After, createDelay } from "../delay"

interface Loan {
  // Puts the text on the clipboard, and what it held back after the delay, unless something else was copied by then.
  // Throws when the clipboard doesn't hold the text, or when something else was copied meanwhile, and then puts nothing back.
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

const refused = "the text could not be put on the clipboard"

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
      const before = changeCount()
      const checkCount = (expected: number): void => {
        if (changeCount() !== expected) throw new Error("something else was copied at the same time")
      }

      // A second text can come before the clipboard is back from the first
      const contents = current?.changeCount === before ? current.contents : read()
      checkCount(before)

      const written = write(text)
      // A write that was refused before it cleared the clipboard leaves nothing to put back
      if (!written && changeCount() === before) throw new Error(refused)
      checkCount(countAfterWrite(before))
      current = { contents, changeCount: countAfterWrite(before) }
      delay.start(seconds, end)
      if (!written) throw new Error(refused)
    },
    end,
  }
}
