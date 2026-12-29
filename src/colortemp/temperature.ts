export const neutral = 6500

const mireds = (kelvin: number): number => 1_000_000 / kelvin

// The temperature part of the way from one to another, from 0 to 1, evenly in mireds
export const temperatureBetween = (from: number, to: number, along: number): number =>
  1_000_000 / (mireds(from) + along * (mireds(to) - mireds(from)))

const majorStepMireds = 10

export function isMajorStep(fromKelvin: number, toKelvin: number): boolean {
  return Math.abs(mireds(toKelvin) - mireds(fromKelvin)) >= majorStepMireds
}
