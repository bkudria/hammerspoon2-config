import { type App, defaultAction, isApp } from "./apps"
import { holdOverlay, type Look } from "./overlay"
import { reportError } from "./report"

// False, or a promise that resolves to false, means the action failed, as hs.application.launchOrFocus reports it
type HyperResult = void | boolean
export type HyperAction = () => HyperResult | Promise<HyperResult>

// An entry that holds an app does the app's default action.
// One that holds keys is a menu, and its description is the menu's name.
export type HyperEntry = [description: string, action: HyperAction | App | HyperKeys]

export interface HyperKeys {
  [key: string]: HyperEntry
}

export interface Menu {
  // The keys that lead to it, as a failure report names them
  key: string
  name: string
  keys: HyperKeys
}

export interface Run {
  key: string
  description: string
  action: HyperAction
}

const modifiers = ["cmd", "alt", "shift", "ctrl"]

export async function runAction(
  key: string,
  description: string,
  action: HyperAction,
  reportFailure: (message: string) => void = reportError,
): Promise<void> {
  const failed = `Hyper ${key} (${description}) failed`
  try {
    if ((await action()) === false) reportFailure(failed)
  } catch (error) {
    reportFailure(`${failed}: ${error}`)
  }
}

function choose(key: string, [description, action]: HyperEntry): { menu: Menu | null; run?: Run } {
  if (typeof action === "function") return { menu: null, run: { key, description, action } }
  if (isApp(action)) return { menu: null, run: { key, description, action: defaultAction(action) } }
  return { menu: { key, name: description, keys: action } }
}

// What a Hyper key does, and the menu that is open after it
export function hyperPress(
  open: Menu | null,
  key: string,
  entry: HyperEntry,
  secureInput: boolean,
): { menu: Menu | null; run?: Run; error?: string } {
  if (open) return { menu: null }

  const chosen = choose(key, entry)
  // A menu opened then would stay open: its keys are caught by an event tap, which sees none while Secure Input is on
  if (chosen.menu && secureInput) {
    return { menu: null, error: `Hyper ${key} (${entry[0]}) cannot open while Secure Input is on` }
  }
  return chosen
}

// What a key press does while a menu is open. A key that neither the menu nor Hyper lists needs no name.
export function menuPress(
  open: Menu,
  hyperKeys: HyperKeys,
  key: string | null,
  flags: readonly string[],
): { menu: Menu | null; run?: Run; swallow: boolean } {
  const held = modifiers.filter((modifier) => flags.includes(modifier)).length

  // Left to the key's own binding, which closes the menu
  if (held === modifiers.length && key !== null && Object.hasOwn(hyperKeys, key)) return { menu: open, swallow: false }

  const entry = key !== null && Object.hasOwn(open.keys, key) ? open.keys[key] : undefined
  if (held > 0 || !entry) return { menu: null, swallow: true }
  return { ...choose(`${open.key} ${key}`, entry), swallow: true }
}

// Every key inside a menu, after the keys that lead to it
export function menuKeys(keys: HyperKeys, path: string[] = []): string[][] {
  return Object.entries(keys).flatMap(([key, [, action]]) => {
    if (typeof action === "function" || isApp(action)) return []
    const menu = [...path, key]
    return [...Object.keys(action).map((inner) => [...menu, inner]), ...menuKeys(action, menu)]
  })
}

export interface Binding {
  key: string
  description: string
  heldByMacOS: boolean
  bound: boolean
}

// What is wrong with the keys once they are bound. A key inside a menu is given with the keys that lead to it.
export function keyProblems(bindings: Binding[], menuKeysWithoutCode: string[][]): string[] {
  return [
    ...bindings.flatMap(({ key, description, heldByMacOS, bound }) => [
      ...(heldByMacOS ? [`Hyper ${key} (${description}) is held by macOS`] : []),
      ...(bound ? [] : [`Could not bind Hyper ${key} (${description})`]),
    ]),
    ...menuKeysWithoutCode.map((path) => `Hyper ${path.join(" ")} is not a key`),
  ]
}

const menuLook: Look = { textSize: 100, textColor: { hex: "#d65d0e" } }

let hyperKeys: HyperKeys = {}
let open: { menu: Menu; dismissOverlay: () => void } | null = null
let tap: HSEventTap | null = null

function closeMenu(): void {
  const closing = open
  open = null
  // Before the overlay is dismissed, which can fail: the tap must not outlive the menu
  tap?.stop()
  closing?.dismissOverlay()
}

function setMenu(menu: Menu | null): void {
  if (menu === (open?.menu ?? null)) return
  closeMenu()
  if (!menu) return

  const { keyDown } = hs.eventtap.eventTypes
  if (keyDown === undefined) throw new Error("Hammerspoon 2 has no keyDown event to watch for")

  const dismissOverlay = holdOverlay(menu.name, menuLook)
  tap ??= hs.eventtap.addWatcher([keyDown], onKeyDown)
  if (!tap?.start().isEnabled()) {
    dismissOverlay()
    throw new Error(`Could not watch the keyboard for the ${menu.name} menu`)
  }
  open = { menu, dismissOverlay }
}

function run({ key, description, action }: Run): void {
  void runAction(key, description, action)
}

function onKeyDown(event: HSEventTapEvent): boolean {
  try {
    if (!open) return hs.eventtap.emit

    // Not hs.keycodes.names: it gives a key one name, and the config may list the key by another
    const names = [...Object.keys(open.menu.keys), ...Object.keys(hyperKeys)]
    const key = names.find((name) => hs.keycodes.map[name] === event.keyCode) ?? null
    const pressed = menuPress(open.menu, hyperKeys, key, event.flags)

    setMenu(pressed.menu)
    const chosen = pressed.run
    // After the tap has answered: macOS switches off a tap that is slow to answer
    if (chosen) hs.timer.doAfter(0, () => run(chosen))
    return pressed.swallow ? hs.eventtap.consume : hs.eventtap.emit
  } catch (error) {
    console.error(`A key press in a Hyper menu failed: ${error}`)
    closeMenu()
    return hs.eventtap.emit
  }
}

function press(key: string, entry: HyperEntry): void {
  const pressed = hyperPress(open?.menu ?? null, key, entry, hs.eventtap.isSecureInputEnabled())
  if (pressed.error) console.error(pressed.error)

  setMenu(pressed.menu)
  if (pressed.run) run(pressed.run)
}

// Binds the keys, and returns what is wrong with them
export function Hyper(keys: HyperKeys): string[] {
  hyperKeys = keys

  const bindings = Object.entries(keys).map(([key, entry]) => ({
    key,
    description: entry[0],
    // A key bound over one of macOS's own shortcuts binds without any sign of trouble
    heldByMacOS: hs.hotkey.systemAssigned(modifiers, key) !== null,
    bound: hs.hotkey.bind(modifiers, key, () => press(key, entry)) !== null,
  }))
  // A menu's key is matched by its code, so one with no code would never be pressed
  const withoutCode = menuKeys(keys).filter((path) => {
    const key = path.at(-1)
    return key === undefined || !(key in hs.keycodes.map)
  })

  return keyProblems(bindings, withoutCode)
}
