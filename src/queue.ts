// Runs the tasks it is given one after another
export function createQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve()

  return (task) => {
    const result = last.then(task)
    last = result.catch(() => undefined)
    return result
  }
}
