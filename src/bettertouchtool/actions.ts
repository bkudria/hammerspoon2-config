// What a trigger does, by BetterTouchTool's own names and numbers
export interface Action {
  BTTPredefinedActionType: number
  BTTPostDistributedNotificationName?: string
  // As JSON
  BTTActionUserInfo?: string
  BTTShortcutToSend?: string
  BTTLayoutIndependentActionChar?: string
  BTTAdditionalActionData?: { BTTActionLogitechMouseName: string; BTTActionLogitechHapticPattern?: number }
}

// The Mac's codes for the keys. Reading them from hs.keycodes would call hs as the config loads.
const modifierCodes = { cmd: 55, shift: 56, alt: 58, ctrl: 59 }
const keyCodes = { w: 13, r: 15, "=": 24, "-": 27 }

export function postNotification(name: string, info: Record<string, string>): Action {
  return {
    BTTPredefinedActionType: 136,
    BTTPostDistributedNotificationName: name,
    BTTActionUserInfo: JSON.stringify(info),
  }
}

export function sendKeys(key: keyof typeof keyCodes, ...modifiers: (keyof typeof modifierCodes)[]): Action {
  const held = modifiers.map((modifier) => modifierCodes[modifier]).toSorted((a, b) => b - a)
  return {
    BTTPredefinedActionType: 264,
    BTTShortcutToSend: [...held, keyCodes[key]].join(","),
    BTTLayoutIndependentActionChar: key,
  }
}

export const missionControl: Action = { BTTPredefinedActionType: 5 }

// Switches a Logitech mouse's wheel between clicking and spinning freely
export function toggleRatchet(mouse: string): Action {
  return { BTTPredefinedActionType: 565, BTTAdditionalActionData: { BTTActionLogitechMouseName: mouse } }
}

export function haptic(mouse: string, pattern: number): Action {
  return {
    BTTPredefinedActionType: 566,
    BTTAdditionalActionData: { BTTActionLogitechMouseName: mouse, BTTActionLogitechHapticPattern: pattern },
  }
}
