import {
  type ActiveLayer,
  bindingFor,
  type Button,
  buttonNumbers,
  type Control,
  type Dial,
  dialNumbers,
  type Scene,
  type Slot,
  type Strip,
  stripOf,
} from "./decklayers"
import { fullDateText, twelveHourTime } from "../clock"
import { gruvbox, type Palette, type Style } from "./gruvbox"
import { type IconName, iconElements } from "./icons"
import type { Reading } from "./level"

interface DialView {
  label: string
  icon: IconName | null
  text: string
  // From 0 to 1, or null for a dial with nothing to measure
  filled: number | null
  muted: boolean
}

export function dialView(dial: Dial | null): DialView | null {
  if (!dial) return null
  const { label, icon = null, level } = dial
  if (!level) return { label, icon, text: "", filled: null, muted: false }

  const reading = level.reading()
  if (!reading) return { label, icon, text: "–", filled: 0, muted: false }
  const { value, muted = false } = reading
  return { label, icon, text: `${Math.round(value)}`, filled: value / 100, muted }
}

const brightest = 44
// Still bright enough to read the clock by
const dimmest = 4
// What the brightest screens would call for, and how far the deck stays below what the screens call for
const matchingBrightest = 50
const belowScreens = 6
// The highest contrast that Lunar gives the screens
const fullContrast = 80

// How bright a quiet deck is, so that it goes with the screens
export function quietBacklight(brightness: Reading | null, contrast: Reading | null): number {
  if (!brightness) return brightest
  const share = (brightness.value / 100) * (contrast ? contrast.value / fullContrast : 1)
  return Math.min(brightest, Math.max(dimmest, Math.floor(matchingBrightest * share) - belowScreens))
}

export const segment = { w: 200, h: 100 }

export function touchedDial(x: number): number {
  return Math.min(4, Math.floor(x / segment.w) + 1)
}

export const textFont = "Iosevka"

export const block = (hex: string, frame?: HSCanvasElement["frame"]): HSCanvasElement => ({
  type: "rectangle",
  action: "fill",
  fillColor: { hex },
  ...(frame ? { frame } : {}),
})

interface Layout {
  width: number
  margin: number
  icon: { size: number; y: number }
  label: { textSize: number; y: number; h: number }
  value: { textSize: number; y: number; h: number }
  bar: { y: number; h: number }
  // Whether there is room for words where an icon or a number would do
  wordy: boolean
}

const quarter: Layout = {
  width: segment.w,
  margin: 16,
  icon: { size: 40, y: 40 },
  label: { textSize: 20, y: 26, h: 26 },
  value: { textSize: 40, y: 14, h: 52 },
  bar: { y: 78, h: 8 },
  wordy: false,
}

const whole: Layout = {
  width: 4 * segment.w,
  margin: 24,
  icon: { size: 48, y: 34 },
  label: { textSize: 36, y: 10, h: 46 },
  value: { textSize: 44, y: 4, h: 56 },
  bar: { y: 66, h: 20 },
  wordy: true,
}

const iconGap = 18

// The dial's icon and its label, or only one of them where there is no room for both
function heading({ label, icon, muted }: DialView, layout: Layout, palette: Palette): HSCanvasElement[] {
  const { margin, icon: iconAt, label: labelAt, wordy } = layout
  const hex = muted ? palette.faint : palette.label
  const labelFrom = (x: number): HSCanvasElement => ({
    type: "text",
    text: label,
    textFont,
    textSize: labelAt.textSize,
    textColor: { hex: palette.label },
    frame: { x, y: labelAt.y, w: layout.width - margin - x, h: labelAt.h },
  })
  if (!icon) return [labelFrom(margin)]

  const drawn = iconElements(icon, { x: margin + iconAt.size / 2, y: iconAt.y, size: iconAt.size, hex, muted })
  return wordy ? [...drawn, labelFrom(margin + iconAt.size + iconGap)] : drawn
}

function meter(view: DialView, layout: Layout, palette: Palette): HSCanvasElement[] {
  const { width, margin: x, value, bar, wordy } = layout
  const w = width - 2 * x
  const barAcross = (across: number, hex: string): HSCanvasElement => block(hex, { x, w: across, ...bar })

  return [
    ...heading(view, layout, palette),
    {
      type: "text",
      text: wordy && view.muted ? "Muted" : view.text,
      textFont,
      textSize: value.textSize,
      textAlignment: "right",
      textColor: { hex: view.muted ? palette.faint : palette.text },
      frame: { x, y: value.y, w, h: value.h },
    },
    ...(view.filled === null
      ? []
      : [barAcross(w, palette.track), barAcross(w * view.filled, view.muted ? palette.faint : palette.accent)]),
  ]
}

function meterOn(dial: Dial | null, layout: Layout, style: Style): HSCanvasElement[] {
  const palette = gruvbox[style]
  const view = dialView(dial)
  return [block(palette.background), ...(view ? meter(view, layout, palette) : [])]
}

export const turningMeter: Strip = ({ deck, style }) => meterOn(deck.turning, whole, style)

export const blank: Strip = () => [block("#000000")]

const clockFont = "HoeflerText-Regular"
const digitsFont = { textFont: clockFont, textSize: 80 }
const halfGap = 6
// Above the strip's edge, as the font leaves room over its tallest digits
const digitsTop = -11

export const clock: Strip = ({ time, style, textWidth }) => {
  const palette = gruvbox[style]
  const text = { type: "text", textFont: clockFont, textColor: { hex: palette.text } } as const
  const { digits, half } = twelveHourTime(time)
  const left = 24
  return [
    block(palette.background),
    {
      ...text,
      ...digitsFont,
      text: digits,
      textAlignment: "left",
      frame: { x: left, y: digitsTop, w: 230, h: 100 },
    },
    {
      ...text,
      text: half,
      textSize: 30,
      textAlignment: "left",
      frame: { x: left + textWidth(digitsFont, digits) + halfGap, y: digitsTop + 46.5, w: 44, h: 40 },
    },
    {
      ...text,
      text: fullDateText(time),
      textSize: 38,
      textAlignment: "right",
      frame: { x: 268, y: digitsTop + 39.5, w: 508, h: 50 },
    },
  ]
}

const movedLeft = <Place extends { x?: number | string }>(place: Place, by: number): Place =>
  typeof place.x === "number" ? { ...place, x: place.x - by } : place

function elementMovedLeft(element: HSCanvasElement, by: number): HSCanvasElement {
  const { frame, center, coordinates } = element
  return {
    ...element,
    ...(frame && { frame: movedLeft(frame, by) }),
    ...(center && { center: movedLeft(center, by) }),
    ...(coordinates && { coordinates: coordinates.map((point) => movedLeft(point, by)) }),
  }
}

// Each part of the strip draws its share of the picture: the same elements, moved left by the parts before it
function quarters(picture: HSCanvasElement[]): HSCanvasElement[][] {
  return dialNumbers.map((_, index) => picture.map((element) => elementMovedLeft(element, index * segment.w)))
}

export const buttonSize = { w: 120, h: 120 }

// A button with nothing to do looks switched off
export function buttonElements(button: Button | null, style: Style): HSCanvasElement[] {
  if (!button) return [block("#000000")]
  const palette = gruvbox[style]
  return [
    block(palette.background),
    {
      type: "text",
      text: button.label,
      textFont,
      textSize: 24,
      textAlignment: "center",
      textColor: { hex: palette.text },
      frame: { x: 6, y: 30, w: buttonSize.w - 12, h: 64 },
    },
  ]
}

export interface Drawing {
  slot: Slot
  elements: HSCanvasElement[]
}

// What to draw in every slot of the deck. The layers are listed from the highest down.
export function drawings(active: ActiveLayer[], scene: Scene): Drawing[] {
  const controlOf = (slot: Slot): Control | null => bindingFor(active, slot)?.control ?? null
  const dials = dialNumbers.map((number): Slot => ({ kind: "dial", number }))
  const buttons = buttonNumbers.map((number): Slot => ({ kind: "button", number }))
  const strip = stripOf(active)
  const parts = strip ? quarters(strip(scene)) : dials.map((slot) => meterOn(controlOf(slot), quarter, scene.style))

  return [
    ...dials.map((slot, index) => ({ slot, elements: parts[index] ?? [] })),
    ...buttons.map((slot) => {
      const button = controlOf(slot)
      return { slot, elements: button?.tile?.(scene) ?? buttonElements(button, scene.style) }
    }),
  ]
}
