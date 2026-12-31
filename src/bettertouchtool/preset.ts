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

// An export in a form that can be compared. What its triggers hold is unknown.
export interface Exported {
  BTTPresetContent: { BTTAppBundleIdentifier: string; BTTTriggers: unknown[] }[]
}

interface Placed {
  app: string
  id: unknown
  trigger: unknown
}

// Each trigger with the app that it belongs to
function placedTriggers({ BTTPresetContent: apps }: Exported): Placed[] {
  return apps.flatMap(({ BTTAppBundleIdentifier: app, BTTTriggers: triggers }) =>
    triggers.map((trigger) => ({ app, id: isObject(trigger) ? trigger.BTTUUID : undefined, trigger })),
  )
}

function isAppWithTriggers(app: unknown): boolean {
  return isObject(app) && typeof app.BTTAppBundleIdentifier === "string" && Array.isArray(app.BTTTriggers)
}

// Whether this is an export of the preset of that name. For a name that BetterTouchTool doesn't have, it exports an empty
// list and no name.
export function isExportOf(name: string, exported: unknown): exported is Exported {
  if (!isObject(exported)) return false
  const { BTTPresetName: exportedName, BTTPresetContent: apps } = exported
  if (!Array.isArray(apps)) return false
  if (exportedName === undefined) return apps.length === 0
  return exportedName === name && apps.every(isAppWithTriggers)
}

// BetterTouchTool leaves BTTEnabled2 out of a trigger that is on
export function switchedOffTriggers(exported: Exported): Trigger[] {
  return placedTriggers(exported)
    .map(({ trigger }) => trigger)
    .filter((trigger): trigger is Trigger => isObject(trigger) && trigger.BTTEnabled2 === 0)
}

// How the triggers with the ID of the one wanted differ from it, or null
function problemOf({ app, id, trigger }: Placed, found: Placed[]): string | null {
  const [only, ...others] = found
  if (!only) return `trigger ${id} is missing`
  if (others.length > 0) return `trigger ${id} is there ${found.length} times`
  if (only.app !== app) return `trigger ${id} belongs to ${only.app}`
  return holds(only.trigger, trigger) ? null : `trigger ${id} differs`
}

// How the triggers of an exported preset differ from those wanted, apart from being switched off
export function presetProblems(wanted: Preset, exported: Exported): string[] {
  const actualTriggers = Map.groupBy(placedTriggers(exported), ({ id }) => id)
  const wantedTriggers = placedTriggers(wanted)
  const wantedIDs = new Set(wantedTriggers.map(({ id }) => id))
  return [
    ...wantedTriggers.flatMap((placed) => problemOf(placed, actualTriggers.get(placed.id) ?? []) ?? []),
    ...[...actualTriggers.keys()].filter((id) => !wantedIDs.has(id)).map((id) => `trigger ${id} was not asked for`),
  ]
}
