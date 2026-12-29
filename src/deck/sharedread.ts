interface SharedRead<Reader, Found> {
  read: (reader: Reader) => Promise<Found>
  // Whether the reader waits for a read that has yet to start, and so will see all that has happened until now
  isWaiting: (reader: Reader) => boolean
}

// Reads in a queue, once for all the readers that ask before the read starts. One that asks later gets another,
// since the read under way may have missed what it asks about.
export function createSharedRead<Reader, Found>(
  inTurn: (task: () => Promise<Found>) => Promise<Found>,
  read: () => Promise<Found>,
): SharedRead<Reader, Found> {
  let next: { readers: Set<Reader>; found: Promise<Found> } | null = null

  const queueRead = (): Promise<Found> =>
    inTurn(() => {
      next = null
      return read()
    })

  return {
    read: (reader) => {
      next ??= { readers: new Set(), found: queueRead() }
      next.readers.add(reader)
      return next.found
    },
    isWaiting: (reader) => next?.readers.has(reader) ?? false,
  }
}
