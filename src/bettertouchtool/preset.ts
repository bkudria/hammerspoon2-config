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

// A trigger with what the messages about it call it, which BetterTouchTool is not told
export interface NamedTrigger {
  name: string
  trigger: Trigger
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

type NameOf = (id: unknown) => string

// What to call the trigger with an ID, which for one that is not among those given is the ID itself
export function namesOf(triggers: NamedTrigger[]): NameOf {
  const names = new Map<unknown, string>(triggers.map(({ name, trigger }) => [trigger.BTTUUID, name]))
  return (id) => names.get(id) ?? `trigger ${id}`
}

const shown = (value: unknown): string => (value === undefined ? "missing" : JSON.stringify(value))

// Where something wanted is not there, by the path to it. Fields that were added are no difference, but a list has to be
// as long as the one wanted.
function differences(actual: unknown, wanted: unknown, path: string[] = []): string[] {
  const place = path.join(".")
  if (actual === wanted) return []
  if (!isObject(wanted) || !isObject(actual) || Array.isArray(wanted) !== Array.isArray(actual)) {
    return [`${place} is ${shown(actual)} and should be ${shown(wanted)}`]
  }
  if (Array.isArray(wanted) && actual.length !== wanted.length) {
    return [`${place} holds ${actual.length} and should hold ${wanted.length}`]
  }
  return Object.entries(wanted).flatMap(([key, value]) => differences(actual[key], value, [...path, key]))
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

// How the triggers with the ID of the one wanted differ from it
function problemsOf({ app, trigger }: Placed, found: Placed[]): string[] {
  const [only, ...others] = found
  if (!only) return ["is missing"]
  if (others.length > 0) return [`is there ${found.length} times`]
  if (only.app !== app) return [`belongs to ${only.app}`]
  return differences(only.trigger, trigger).map((difference) => `differs: ${difference}`)
}

// How the triggers of an exported preset differ from those wanted, apart from being switched off
export function presetProblems(wanted: Preset, exported: Exported, nameOf: NameOf): string[] {
  const actualTriggers = Map.groupBy(placedTriggers(exported), ({ id }) => id)
  const wantedTriggers = placedTriggers(wanted)
  const wantedIDs = new Set(wantedTriggers.map(({ id }) => id))
  return [
    ...wantedTriggers.flatMap((placed) =>
      problemsOf(placed, actualTriggers.get(placed.id) ?? []).map((problem) => `${nameOf(placed.id)} ${problem}`),
    ),
    ...[...actualTriggers.keys()].filter((id) => !wantedIDs.has(id)).map((id) => `${nameOf(id)} was not asked for`),
  ]
}
