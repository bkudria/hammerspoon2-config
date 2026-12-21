export interface Keystroke {
  mods: string[]
  key: string
}

export function sendKeystroke({ mods, key }: Keystroke): void {
  hs.eventtap.keyStroke(mods, key)
}

export function sending(keystroke: Keystroke): () => void {
  return () => sendKeystroke(keystroke)
}
