import type { Arrows } from "./arrows"
import type { Buttons } from "./remote"

export interface App {
  bundleID: string
  arrows?: Arrows
  buttons?: Buttons
  // Taken whenever the app is running, before the app in front
  buttonsWhileRunning?: Buttons
  // What the app's own key does while the app is in front
  whenFrontmost?: () => void | Promise<void>
}
