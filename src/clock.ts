import { type OverlayStyle, showOverlay } from "./overlay"

const twoDigits = (value: number): string => String(value).padStart(2, "0")

export function timeText(moment: Date): string {
  return `${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`
}

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" })
const month = new Intl.DateTimeFormat("en-US", { month: "long" })

export function dateText(day: Date): string {
  return `${weekday.format(day)}\n${month.format(day)} ${twoDigits(day.getDate())}`
}

export function nextFullHour(after: Date): Date {
  const next = new Date(after)
  next.setHours(after.getHours() + 1, 0, 0, 0)
  return next
}

const toleranceMs = 60_000

// A timer can fire a moment early, or long after its hour when the Mac has slept through it.
export function hourToShow(firedAt: Date, lastShown: Date | null): Date | null {
  const nearest = new Date(firedAt)
  nearest.setHours(firedAt.getHours() + (firedAt.getMinutes() >= 30 ? 1 : 0), 0, 0, 0)

  const offBy = Math.abs(firedAt.getTime() - nearest.getTime())
  const alreadyShown = lastShown?.getTime() === nearest.getTime()
  return offBy <= toleranceMs && !alreadyShown ? nearest : null
}

const style: OverlayStyle = { font: "Futura-Bold", size: 200, color: "#fb4934" }

export function showTime(): void {
  showOverlay(timeText(new Date()), style)
}

export function showDate(): void {
  showOverlay(dateText(new Date()), style)
}
