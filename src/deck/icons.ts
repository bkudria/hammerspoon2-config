interface Point {
  x: number
  y: number
}

interface Drawn {
  hex: string
  muted?: boolean
}

// Drawn in a square from -0.5 to 0.5, and then put in its place
type Icon = (drawn: Drawn) => HSCanvasElement[]

export type IconName = "sun" | "contrast" | "speaker" | "cross" | "question" | "bulb" | "hourglass" | "check"

const lineWidth = 0.09
const boldWidth = 0.14
const middle = { x: 0, y: 0 }

const line = (hex: string, coordinates: Point[], strokeWidth = lineWidth): HSCanvasElement => ({
  type: "segments",
  action: "stroke",
  strokeColor: { hex },
  strokeWidth,
  coordinates,
})

const shape = (hex: string, coordinates: Point[]): HSCanvasElement => ({
  type: "segments",
  action: "fill",
  closed: true,
  fillColor: { hex },
  coordinates,
})

const disc = (hex: string, center: Point, radius: number): HSCanvasElement => ({
  type: "circle",
  action: "fill",
  fillColor: { hex },
  center,
  radius,
})

const onCircle = (radius: number, degrees: number, center: Point = middle): Point => ({
  x: center.x + radius * Math.cos((degrees * Math.PI) / 180),
  y: center.y + radius * Math.sin((degrees * Math.PI) / 180),
})

const rays = [0, 45, 90, 135, 180, 225, 270, 315]

const sun: Icon = ({ hex }) => [
  disc(hex, middle, 0.23),
  ...rays.map((degrees) => line(hex, [onCircle(0.34, degrees), onCircle(0.48, degrees)])),
]

const contrast: Icon = ({ hex }) => [
  { type: "circle", action: "stroke", strokeColor: { hex }, strokeWidth: lineWidth, center: middle, radius: 0.4 },
  { type: "arc", action: "fill", fillColor: { hex }, center: middle, radius: 0.4, startAngle: -90, endAngle: 90 },
]

const speakerBody: Point[] = [
  { x: -0.46, y: -0.15 },
  { x: -0.28, y: -0.15 },
  { x: -0.04, y: -0.38 },
  { x: -0.04, y: 0.38 },
  { x: -0.28, y: 0.15 },
  { x: -0.46, y: 0.15 },
]

const waveAngles = Array.from({ length: 13 }, (_, index) => -50 + (index * 100) / 12)
const wave = (radius: number): Point[] => waveAngles.map((degrees) => onCircle(radius, degrees, { x: 0.02, y: 0 }))
const waves = [wave(0.2), wave(0.38)]

const muteMark: Point[][] = [
  [
    { x: 0.12, y: -0.15 },
    { x: 0.42, y: 0.15 },
  ],
  [
    { x: 0.12, y: 0.15 },
    { x: 0.42, y: -0.15 },
  ],
]

const speaker: Icon = ({ hex, muted }) => [
  shape(hex, speakerBody),
  ...(muted ? muteMark : waves).map((points) => line(hex, points)),
]

const cross: Icon = ({ hex }) => [
  line(
    hex,
    [
      { x: -0.32, y: -0.32 },
      { x: 0.32, y: 0.32 },
    ],
    boldWidth,
  ),
  line(
    hex,
    [
      { x: -0.32, y: 0.32 },
      { x: 0.32, y: -0.32 },
    ],
    boldWidth,
  ),
]

const hookAngles = Array.from({ length: 25 }, (_, index) => 180 + index * 10)
// Round from the left over the top, and then in to the stem
const hook: Point[] = [
  ...hookAngles.map((degrees) => onCircle(0.2, degrees, { x: 0, y: -0.18 })),
  { x: 0, y: 0.07 },
  { x: 0, y: 0.17 },
]

const question: Icon = ({ hex }) => [line(hex, hook, boldWidth), disc(hex, { x: 0, y: 0.38 }, 0.085)]

const bulb: Icon = ({ hex }) => [
  disc(hex, { x: 0, y: -0.12 }, 0.28),
  shape(hex, [
    { x: -0.15, y: 0.08 },
    { x: 0.15, y: 0.08 },
    { x: 0.12, y: 0.26 },
    { x: -0.12, y: 0.26 },
  ]),
  line(
    hex,
    [
      { x: -0.11, y: 0.35 },
      { x: 0.11, y: 0.35 },
    ],
    0.07,
  ),
  line(
    hex,
    [
      { x: -0.06, y: 0.45 },
      { x: 0.06, y: 0.45 },
    ],
    0.07,
  ),
]

const hourglass: Icon = ({ hex }) => [
  shape(hex, [{ x: -0.26, y: -0.34 }, { x: 0.26, y: -0.34 }, middle]),
  shape(hex, [middle, { x: 0.26, y: 0.34 }, { x: -0.26, y: 0.34 }]),
  ...[-0.4, 0.4].map((y) =>
    line(
      hex,
      [
        { x: -0.32, y },
        { x: 0.32, y },
      ],
      0.1,
    ),
  ),
]

const check: Icon = ({ hex }) => [
  line(
    hex,
    [
      { x: -0.36, y: 0.02 },
      { x: -0.12, y: 0.26 },
      { x: 0.36, y: -0.26 },
    ],
    boldWidth,
  ),
]

const icons: Record<IconName, Icon> = { sun, contrast, speaker, cross, question, bulb, hourglass, check }

interface Place extends Point {
  size: number
}

function placed(element: HSCanvasElement, { x, y, size }: Place): HSCanvasElement {
  const put = (point: { x?: number | string; y?: number | string }): Point => ({
    x: x + Number(point.x) * size,
    y: y + Number(point.y) * size,
  })
  return {
    ...element,
    ...(element.center && { center: put(element.center), radius: Number(element.radius) * size }),
    ...(element.coordinates && { coordinates: element.coordinates.map(put) }),
    ...(element.strokeWidth && { strokeWidth: element.strokeWidth * size }),
  }
}

// The icon with its middle at x and y
export function iconElements(name: IconName, { hex, muted, ...place }: Place & Drawn): HSCanvasElement[] {
  return icons[name]({ hex, muted }).map((element) => placed(element, place))
}
