const twoDigits = (value: number): string => String(value).padStart(2, "0")

export function timeText(moment: Date): string {
  return `${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`
}
