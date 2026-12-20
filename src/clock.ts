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

const style: OverlayStyle = { font: "Futura-Bold", size: 200, color: "#fb4934" }

export function showTime(): void {
  showOverlay(timeText(new Date()), style)
}

export function showDate(): void {
  showOverlay(dateText(new Date()), style)
}
