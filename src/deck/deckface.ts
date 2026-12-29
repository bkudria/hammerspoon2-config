import {
  type ActiveLayer,
  bindingFor,
  type Button,
  buttonNumbers,
  type Control,
  type Dial,
  dialNumbers,
  type Showing,
  type Slot,
  type Strip,
  stripOf,
} from "./decklayers"
import { fullDateText, shortTimeText } from "../clock"
import { gruvbox, type Palette, type Style } from "./gruvbox"
import type { Reading } from "./level"

interface DialView {
  label: string
  text: string
  // From 0 to 1, or null for a dial with nothing to measure
  filled: number | null
  muted: boolean
}

export function dialView(dial: Dial | null): DialView | null {
  if (!dial) return null
  const { label, level } = dial
  if (!level) return { label, text: "", filled: null, muted: false }

  const reading = level.reading()
  if (!reading) return { label, text: "–", filled: 0, muted: false }
  const muted = reading.muted ?? false
  return { label, text: muted ? "Muted" : `${Math.round(reading.value)}`, filled: reading.value / 100, muted }
}

const brightest = 50
const dimmest = 10
// The highest contrast that Lunar gives the screens
const fullContrast = 80

// How bright the deck is at rest, so that it goes with the screens
export function backlight(brightness: Reading | null, contrast: Reading | null): number {
  if (!brightness) return brightest
  const share = (brightness.value / 100) * (contrast ? contrast.value / fullContrast : 1)
  return Math.min(brightest, Math.max(dimmest, Math.floor(brightest * share)))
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
  label: { textSize: number; y: number; h: number }
  value: { textSize: number; y: number; h: number; textAlignment: "left" | "right" }
  bar: { y: number; h: number }
}

const quarter: Layout = {
  width: segment.w,
  margin: 16,
  label: { textSize: 20, y: 6, h: 26 },
  value: { textSize: 34, y: 30, h: 44, textAlignment: "left" },
  bar: { y: 78, h: 8 },
}

const whole: Layout = {
  width: 4 * segment.w,
  margin: 24,
  label: { textSize: 36, y: 10, h: 46 },
  value: { textSize: 44, y: 4, h: 56, textAlignment: "right" },
  bar: { y: 66, h: 20 },
}

function meter(view: DialView, { width, margin, label, value, bar }: Layout, palette: Palette): HSCanvasElement[] {
  const x = margin
  const w = width - 2 * margin
  const barAcross = (across: number, hex: string): HSCanvasElement => block(hex, { x, w: across, ...bar })

  return [
    {
      type: "text",
      text: view.label,
      textFont,
      textSize: label.textSize,
      textColor: { hex: palette.label },
      frame: { x, y: label.y, w, h: label.h },
    },
    {
      type: "text",
      text: view.text,
      textFont,
      textSize: value.textSize,
      textAlignment: value.textAlignment,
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

export const turningMeter: Strip = ({ turned, style }) => meterOn(turned, whole, style)

export const blank: Strip = () => [block("#000000")]

const clockFont = "HoeflerText-Regular"

export const clock: Strip = ({ time, style }) => {
  const palette = gruvbox[style]
  const text = { type: "text", textFont: clockFont, textColor: { hex: palette.text } } as const
  return [
    block(palette.background),
    {
      ...text,
      text: shortTimeText(time),
      textSize: 80,
      textAlignment: "left",
      frame: { x: 24, y: 0, w: 230, h: 100 },
    },
    {
      ...text,
      text: fullDateText(time),
      textSize: 34,
      textAlignment: "right",
      frame: { x: 264, y: 30, w: 512, h: 50 },
    },
  ]
}

// Each part of the strip draws its share of the picture: the same elements, moved left by the parts before it
function quarters(picture: HSCanvasElement[]): HSCanvasElement[][] {
  return dialNumbers.map((_, index) =>
    picture.map((element) => {
      const x = element.frame?.x
      return typeof x === "number" ? { ...element, frame: { ...element.frame, x: x - index * segment.w } } : element
    }),
  )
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
export function drawings(active: ActiveLayer[], showing: Showing): Drawing[] {
  const controlOf = (slot: Slot): Control | null => bindingFor(active, slot, showing.deck)?.control ?? null
  const dials = dialNumbers.map((number): Slot => ({ kind: "dial", number }))
  const buttons = buttonNumbers.map((number): Slot => ({ kind: "button", number }))
  const strip = stripOf(active)
  const parts = strip ? quarters(strip(showing)) : dials.map((slot) => meterOn(controlOf(slot), quarter, showing.style))

  return [
    ...dials.map((slot, index) => ({ slot, elements: parts[index] ?? [] })),
    ...buttons.map((slot) => {
      const button = controlOf(slot)
      return { slot, elements: button?.tile?.(showing) ?? buttonElements(button, showing.style) }
    }),
  ]
}
