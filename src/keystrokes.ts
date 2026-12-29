type Modifier = "cmd" | "alt" | "shift" | "ctrl"

// An action that presses a key in the app in front
export function stroke(key: string, ...modifiers: Modifier[]): () => void {
  return () => hs.eventtap.keyStroke(modifiers, key)
}

// An action that types a text into the app in front
export function typeText(text: string): () => void {
  return () => hs.eventtap.keyStrokes(text)
}
