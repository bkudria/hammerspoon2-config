import type { RemoteButton } from "../remote"
import type { Trigger } from "./preset"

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

const runTerminalCommand = 137

export const remoteTriggers: Trigger[] = Object.entries(triggerTypes).map(([name, type]) => ({
  BTTTriggerClass: "BTTTriggerTypeSiriRemote",
  BTTTriggerType: type,
  // The same on each load, so that a trigger can be told from the others when the preset is read back
  BTTUUID: `5C1E7B0A-93D4-4F26-A8B1-${`${type}`.padStart(12, "0")}`,
  BTTEnabled: 0,
  BTTActionsToExecute: [
    {
      BTTPredefinedActionType: runTerminalCommand,
      BTTTerminalCommand: `printf '%s\\n' 'remoteButton("${name}")' | /opt/homebrew/bin/hs2 --no-prompt`,
    },
  ],
}))
