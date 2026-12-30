import { createDelay } from "./delay"
import { showOverlay } from "./overlay"

const twoDigits = (value: number): string => String(value).padStart(2, "0")

export function timeText(moment: Date): string {
  return `${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`
}

interface TwelveHourTime {
  digits: string
  half: "am" | "pm"
}

export function twelveHourTime(moment: Date): TwelveHourTime {
  const hours = moment.getHours()
  return { digits: `${hours % 12 || 12}:${twoDigits(moment.getMinutes())}`, half: hours < 12 ? "am" : "pm" }
}

// Named here because an Intl.DateTimeFormat would keep the time zone it was made in
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

const weekday = (day: Date): string => weekdays[day.getDay()] as string
const month = (day: Date): string => months[day.getMonth()] as string

export function dateText(day: Date): string {
  return `${weekday(day)}\n${month(day)} ${twoDigits(day.getDate())}`
}

export function fullDateText(day: Date): string {
  return `${weekday(day)}, ${day.getDate()} ${month(day)} ${day.getFullYear()}`
}

export function shortDateAndTimeText(moment: Date): string {
  return `${month(moment).slice(0, 3)} ${moment.getDate()}, ${moment.getFullYear()}, ${timeText(moment)}`
}

const hourMs = 3_600_000

// Counted back from the moment, as setting the hours would take the second of two equal hours for the first
function startOfHour(moment: Date): number {
  return moment.getTime() - moment.getMinutes() * 60_000 - moment.getSeconds() * 1000 - moment.getMilliseconds()
}

export function nextFullHour(after: Date): Date {
  return new Date(startOfHour(after) + hourMs)
}

// A timer can fire a moment early, so the wait ends a second into the minute
export function secondsUntilNextMinute(now: Date): number {
  return 61 - now.getSeconds() - now.getMilliseconds() / 1000
}

const toleranceMs = 60_000

// A timer can fire a moment early, or long after its hour when the Mac has slept through it.
export function hourToShow(firedAt: Date, lastShown: Date | null): Date | null {
  const nearest = new Date(startOfHour(firedAt) + (firedAt.getMinutes() >= 30 ? hourMs : 0))

  const offBy = Math.abs(firedAt.getTime() - nearest.getTime())
  const alreadyShown = lastShown?.getTime() === nearest.getTime()
  return offBy <= toleranceMs && !alreadyShown ? nearest : null
}

export function showTime(): void {
  showOverlay(timeText(new Date()))
}

export function showDate(): void {
  showOverlay(dateText(new Date()))
}

let lastShown: Date | null = null
const nextDisplay = createDelay()

function scheduleNextHour(): void {
  const now = new Date()
  const next = nextFullHour(now)
  nextDisplay.start((next.getTime() - now.getTime()) / 1000, showHourIfDue)
  console.log(`Clock: next hourly display at ${timeText(next)}`)
}

function showHourIfDue(): void {
  const hour = hourToShow(new Date(), lastShown)
  // Scheduled before anything is drawn, so that a failure to draw doesn't end the hourly display
  scheduleNextHour()

  if (!hour) {
    console.log("Clock: timer fired away from a new hour, nothing shown")
    return
  }
  lastShown = hour
  console.log(`Clock: showing ${timeText(hour)} on the hour`)
  showOverlay(timeText(hour))
}

export function startHourlyTime(): void {
  scheduleNextHour()
  hs.power.on("systemDidWake", scheduleNextHour)
}

// Runs each time the minute changes, for what shows the time
export function everyMinute(run: () => void): void {
  const next = createDelay()
  const wait = (): void =>
    next.start(secondsUntilNextMinute(new Date()), () => {
      wait()
      run()
    })

  wait()
  // A timer that was set before the Mac slept may not fire at its time
  hs.power.on("systemDidWake", wait)
}
