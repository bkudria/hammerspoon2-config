import type { Action } from "./actions"

// The fields that this config sets, by BetterTouchTool's own names. It fills in the rest.
export interface Trigger {
  BTTTriggerClass: string
  BTTTriggerType: number
  BTTUUID: string
  // Not whether the trigger is on, which is BTTEnabled2, but whether BetterTouchTool shows an icon when it fires
  BTTEnabled?: 0 | 1
  // On a mouse button, 1 is its release
  BTTTriggerOnDown?: 0 | 1
  // The condition as text. An import ignores it, and takes the encoded one.
  BTTTriggerConditionsFormatReadOnly?: string
  BTTTriggerConditionsData?: string
  BTTAdditionalDataJSON?: Record<string, string | number | boolean>
  BTTActionsToExecute?: Action[]
}

export interface Preset {
  BTTPresetName: string
  BTTPresetContent: { BTTAppBundleIdentifier: string; BTTAppName: string; BTTTriggers: Trigger[] }[]
}

// A preset whose triggers work in every app
export function presetOf(name: string, triggers: Trigger[]): Preset {
  return {
    BTTPresetName: name,
    BTTPresetContent: [{ BTTAppBundleIdentifier: "BT.G", BTTAppName: "Global", BTTTriggers: triggers }],
  }
}

export function triggersWithoutIcon(preset: Preset): string[] {
  return preset.BTTPresetContent.flatMap((app) => app.BTTTriggers)
    .filter((trigger) => trigger.BTTEnabled === 0)
    .map((trigger) => trigger.BTTUUID)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

// Whether everything wanted is there, whatever fields were added to it. A list has to be as long as the one wanted.
function holds(actual: unknown, wanted: unknown): boolean {
  if (!isObject(wanted)) return actual === wanted
  if (!isObject(actual)) return false
  if (Array.isArray(wanted) && (!Array.isArray(actual) || actual.length !== wanted.length)) return false
  return Object.entries(wanted).every(([key, value]) => holds(actual[key], value))
}

function listIn(holder: unknown, key: string): unknown[] {
  const list = isObject(holder) ? holder[key] : undefined
  return Array.isArray(list) ? list : []
}

function triggersIn(preset: unknown): Map<unknown, unknown> {
  const triggers = listIn(preset, "BTTPresetContent").flatMap((app) => listIn(app, "BTTTriggers"))
  return new Map(triggers.map((trigger) => [isObject(trigger) ? trigger.BTTUUID : undefined, trigger]))
}

// An export leaves BTTEnabled2 out of a trigger that is on
function isSwitchedOff(trigger: unknown): boolean {
  return isObject(trigger) && trigger.BTTEnabled2 === 0
}

// How the triggers of an exported preset differ from those wanted, all of which are to be on
export function presetProblems(wanted: Preset, exported: unknown): string[] {
  const actualTriggers = triggersIn(exported)
  const wantedTriggers = triggersIn(wanted)
  return [
    ...[...wantedTriggers].flatMap(([id, trigger]) => {
      if (!actualTriggers.has(id)) return [`trigger ${id} is missing`]
      const actual = actualTriggers.get(id)
      if (!holds(actual, trigger)) return [`trigger ${id} differs`]
      return isSwitchedOff(actual) ? [`trigger ${id} is switched off`] : []
    }),
    ...[...actualTriggers.keys()]
      .filter((id) => !wantedTriggers.has(id))
      .map((id) => `trigger ${id} was not asked for`),
  ]
}
