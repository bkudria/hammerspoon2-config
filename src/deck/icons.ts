interface Point {
  x: number
  y: number
}

interface Drawn {
  hex: string
  muted: boolean
}

// Drawn in a square from -0.5 to 0.5, and then put in its place
type Icon = (drawn: Drawn) => HSCanvasElement[]

export type IconName = "sun" | "contrast" | "speaker"

const lineWidth = 0.09
const middle = { x: 0, y: 0 }

const line = (hex: string, coordinates: Point[]): HSCanvasElement => ({
  type: "segments",
  action: "stroke",
  strokeColor: { hex },
  strokeWidth: lineWidth,
  coordinates,
})

const onCircle = (radius: number, degrees: number, center: Point = middle): Point => ({
  x: center.x + radius * Math.cos((degrees * Math.PI) / 180),
  y: center.y + radius * Math.sin((degrees * Math.PI) / 180),
})

const rays = [0, 45, 90, 135, 180, 225, 270, 315]

const sun: Icon = ({ hex }) => [
  { type: "circle", action: "fill", fillColor: { hex }, center: middle, radius: 0.23 },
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

const cross: Point[][] = [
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
  { type: "segments", action: "fill", closed: true, fillColor: { hex }, coordinates: speakerBody },
  ...(muted ? cross : waves).map((points) => line(hex, points)),
]

const icons: Record<IconName, Icon> = { sun, contrast, speaker }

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
