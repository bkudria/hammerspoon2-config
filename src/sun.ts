export interface Place {
  latitude: number
  longitude: number
}

const radians = (degrees: number): number => (degrees * Math.PI) / 180
const degrees = (radians: number): number => (radians * 180) / Math.PI

const julianCenturiesSince2000 = (moment: Date): number =>
  (moment.getTime() / 86_400_000 + 2_440_587.5 - 2_451_545) / 36_525

// The sun's elevation above the horizon in degrees, by NOAA's solar position equations, without refraction
export function sunElevation(moment: Date, place: Place): number {
  const t = julianCenturiesSince2000(moment)

  const meanLongitude = (280.46646 + t * (36_000.76983 + t * 0.0003032)) % 360
  const meanAnomaly = 357.52911 + t * (35_999.05029 - 0.0001537 * t)
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const center =
    Math.sin(radians(meanAnomaly)) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(radians(2 * meanAnomaly)) * (0.019993 - 0.000101 * t) +
    Math.sin(radians(3 * meanAnomaly)) * 0.000289
  const omega = 125.04 - 1934.136 * t
  const apparentLongitude = meanLongitude + center - 0.00569 - 0.00478 * Math.sin(radians(omega))

  const meanObliquity = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60
  const obliquity = meanObliquity + 0.00256 * Math.cos(radians(omega))
  const declination = Math.asin(Math.sin(radians(obliquity)) * Math.sin(radians(apparentLongitude)))

  const y = Math.tan(radians(obliquity / 2)) ** 2
  const equationOfTimeMinutes =
    4 *
    degrees(
      y * Math.sin(2 * radians(meanLongitude)) -
        2 * eccentricity * Math.sin(radians(meanAnomaly)) +
        4 * eccentricity * y * Math.sin(radians(meanAnomaly)) * Math.cos(2 * radians(meanLongitude)) -
        0.5 * y * y * Math.sin(4 * radians(meanLongitude)) -
        1.25 * eccentricity * eccentricity * Math.sin(2 * radians(meanAnomaly)),
    )

  const utcMinutes = (moment.getTime() / 60_000) % 1440
  const trueSolarMinutes = (((utcMinutes + equationOfTimeMinutes + 4 * place.longitude) % 1440) + 1440) % 1440
  const hourAngle = radians(trueSolarMinutes / 4 - 180)

  const latitude = radians(place.latitude)
  const cosZenith =
    Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle)
  return 90 - degrees(Math.acos(Math.min(1, Math.max(-1, cosZenith))))
}
