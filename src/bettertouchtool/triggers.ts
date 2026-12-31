import type { Action } from "./actions"
import type { NamedTrigger, Trigger } from "./preset"

// BetterTouchTool's numbers for events of the Mac
const eventTypes = { clipboardChanged: 783, notificationShown: 811, audioOutputChanged: 833 }
const scrollTypes = { down: 996, up: 997 }

// The ID is the same on each load, so that a trigger can be told from the others when the preset is read back
export function trigger(name: string, kind: string, type: number, fields: Partial<Trigger>): NamedTrigger {
  return {
    name,
    trigger: {
      BTTTriggerClass: `BTTTriggerType${kind}`,
      BTTTriggerType: type,
      BTTUUID: `5C1E7B0A-93D4-4F26-A8B1-${`${type}`.padStart(12, "0")}`,
      ...fields,
    },
  }
}

export function mouseButton(button: number, moment: "press" | "release", action: Action): NamedTrigger {
  return trigger(`mouse button ${button} ${moment}`, "NormalMouse", 1000 + button, {
    BTTTriggerOnDown: moment === "release" ? 1 : 0,
    BTTActionsToExecute: [action],
  })
}

export function scroll(
  direction: keyof typeof scrollTypes,
  { whileHolding }: { whileHolding: number },
  action: Action,
): NamedTrigger {
  return trigger(
    `scroll ${direction} while holding mouse button ${whileHolding}`,
    "NormalMouse",
    scrollTypes[direction],
    {
      BTTTriggerConditionsFormatReadOnly: `currently_pressed_mouse_buttons CONTAINS "${whileHolding}"`,
      BTTActionsToExecute: [action],
    },
  )
}

export function on(event: keyof typeof eventTypes, action: Action): NamedTrigger {
  return trigger(`event ${event}`, "OtherTriggers", eventTypes[event], { BTTActionsToExecute: [action] })
}

// The settings of a Logitech mouse, named as BetterTouchTool does after its BTTLogitech
export function mouseSettings(mouse: string, settings: Record<string, string | number | boolean>): NamedTrigger {
  const named = { MouseName: mouse, MouseNameSelector: mouse, ...settings }
  return trigger(`settings of ${mouse}`, "NormalMouse", 1324, {
    BTTAdditionalDataJSON: Object.fromEntries(
      Object.entries(named).map(([name, value]) => [`BTTLogitech${name}`, value]),
    ),
  })
}
