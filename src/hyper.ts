// A promise that resolves to false means the action failed, as hs.application.launchOrFocus reports it
export type HyperAction = () => void | Promise<unknown>

// An entry with no action records a key that another tool holds
export type HyperKeys = Record<string, [description: string, action?: HyperAction]>

type Listed = [key: string, description: string]
type Binding = [...Listed, action: HyperAction]

const modifiers = ["cmd", "alt", "shift", "ctrl"]

// A key that is not assignable cannot be bound: its name is unknown, or Hammerspoon 2 has bound it already
export function planKeys(
  keys: HyperKeys,
  assignable: (key: string) => boolean,
): { toBind: Binding[]; unassignable: Listed[] } {
  const toBind: Binding[] = []
  const unassignable: Listed[] = []
  for (const [key, [description, action]] of Object.entries(keys)) {
    if (!assignable(key)) unassignable.push([key, description])
    else if (action) toBind.push([key, description, action])
  }
  return { toBind, unassignable }
}

export async function runAction(
  key: string,
  description: string,
  action: HyperAction,
  reportFailure: (message: string) => void = console.error,
): Promise<void> {
  const failed = `Hyper ${key} (${description}) failed`
  try {
    if ((await action()) === false) reportFailure(failed)
  } catch (error) {
    reportFailure(`${failed}: ${error}`)
  }
}

export function Hyper(keys: HyperKeys): void {
  const { toBind, unassignable } = planKeys(keys, (key) => hs.hotkey.assignable(modifiers, key))

  for (const [key, description] of unassignable) console.error(`Hyper ${key} (${description}) is not assignable`)

  for (const [key, description, action] of toBind) {
    const bound = hs.hotkey.bind(modifiers, key, () => {
      // A key that another app holds binds without error and never fires; the log tells the two apart
      console.log(`Hyper ${key}: ${description}`)
      void runAction(key, description, action)
    })
    if (!bound) console.error(`Could not bind Hyper ${key}`)
  }
}
