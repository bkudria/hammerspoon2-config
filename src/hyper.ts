// A promise that resolves to false means the action failed, as hs.application.launchOrFocus reports it
export type HyperAction = () => void | Promise<unknown>

export type HyperKeys = Record<string, [description: string, action: HyperAction]>

const modifiers = ["cmd", "alt", "shift", "ctrl"]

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
  for (const [key, [description, action]] of Object.entries(keys)) {
    // A key bound over one of macOS's own shortcuts binds without any sign of trouble
    if (hs.hotkey.systemAssigned(modifiers, key)) console.error(`Hyper ${key} (${description}) is held by macOS`)

    const bound = hs.hotkey.bind(modifiers, key, () => void runAction(key, description, action))
    if (!bound) console.error(`Could not bind Hyper ${key}`)
  }
}
