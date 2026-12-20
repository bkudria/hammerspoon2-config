export type HyperKeys = Record<string, [description: string, action: () => void]>

const modifiers = ["cmd", "alt", "shift", "ctrl"]

export function Hyper(keys: HyperKeys): void {
  for (const [key, [description, action]] of Object.entries(keys)) {
    const bound = hs.hotkey.bind(modifiers, key, () => {
      // A key that another app holds binds without error and never fires; the log tells the two apart
      console.log(`Hyper ${key}: ${description}`)
      action()
    })
    if (!bound) console.error(`Could not bind Hyper ${key}`)
  }
}
