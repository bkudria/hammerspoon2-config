const twoDigits = (value: number): string => String(value).padStart(2, "0")

export function timeText(moment: Date): string {
  return `${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`
}

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" })
const month = new Intl.DateTimeFormat("en-US", { month: "long" })

export function dateText(day: Date): string {
  return `${weekday.format(day)}\n${month.format(day)} ${twoDigits(day.getDate())}`
}

export function showTime(): void {
  hs.ui.alert(timeText(new Date())).show()
}

export function showDate(): void {
  hs.ui.alert(dateText(new Date())).show()
}
