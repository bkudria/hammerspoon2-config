import { type RemoteButton, remoteNotification } from "../remote"
import { postNotification } from "./actions"
import type { NamedTrigger } from "./preset"
import { trigger } from "./triggers"

// BetterTouchTool's numbers for the buttons of a Siri Remote
const triggerTypes: Record<RemoteButton, number> = {
  tapup: 345,
  tapdown: 346,
  tapleft: 343,
  tapright: 344,
  back: 325,
  screen: 324,
  playpause: 323,
  mute: 361,
  plus: 320,
  minus: 321,
  microphone: 322,
  power: 355,
}

export const remoteTriggers: NamedTrigger[] = Object.entries(triggerTypes).map(([button, type]) =>
  trigger(`remote button ${button}`, "SiriRemote", type, {
    BTTEnabled: 0,
    BTTActionsToExecute: [postNotification(remoteNotification, { button })],
  }),
)
