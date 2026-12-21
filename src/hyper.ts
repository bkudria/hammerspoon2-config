// A promise that resolves to false means the action failed, as hs.application.launchOrFocus reports it
export type HyperAction = () => void | Promise<unknown>

// An entry with no action records a key that another tool holds
export type HyperKeys = Record<string, [description: string, action?: HyperAction]>

type Listed = [key: string, description: string]
type Binding = [...Listed, action: HyperAction]

const modifiers = ["cmd", "alt", "shift", "ctrl"]

export function keysToBind(keys: HyperKeys): Binding[] {
  return Object.entries(keys).flatMap(([key, [description, action]]): Binding[] =>
    action ? [[key, description, action]] : [],
  )
}

export function keysMacOSHolds(keys: HyperKeys, macOSHolds: (key: string) => boolean): Listed[] {
  return Object.entries(keys).flatMap(([key, [description]]): Listed[] => (macOSHolds(key) ? [[key, description]] : []))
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
  const heldByMacOS = keysMacOSHolds(keys, (key) => hs.hotkey.systemAssigned(modifiers, key) !== null)
  for (const [key, description] of heldByMacOS) console.error(`Hyper ${key} (${description}) is held by macOS`)

  for (const [key, description, action] of keysToBind(keys)) {
    const bound = hs.hotkey.bind(modifiers, key, () => void runAction(key, description, action))
    if (!bound) console.error(`Could not bind Hyper ${key}`)
  }
}
