import type { Pose } from './simulation'
import type { Coast } from './oceanFields'


export type DestinationId = 'home' | 'projects' | 'technology' | 'experience' | 'open-source' | 'lighthouse' | 'secret'
type ContentId = 'about' | 'projects' | 'skills' | 'experience' | 'open-source' | 'contact' | 'exploration'
type Point = Readonly<Pick<Pose, 'x' | 'z'>>
type Footprint = readonly [west: number, north: number, east: number, south: number]

// Water coordinates are metres. All headings are radians clockwise from north.
// Dock is the resting centre, spawn is the departure pose, marker is on the pier.
export type Destination = Readonly<{
  id: DestinationId
  name: string
  contentId: ContentId
  enabled: boolean
  position: Point
  dock: Readonly<Pose>
  spawn: Readonly<Pose>
  approach: Point
  direction: Point
  clearance: number
  interactionRadius: number
  exitRadius: number
  focus: Point
  marker: Point
  boundaries: { readonly land: Coast | null; readonly piers: readonly Footprint[] }
}>

const jetty = { edge: -4, length: 12, width: 2.65, boathouse: { x: -15.45, z: -2.9 } }
const crane = { x: -8.5, z: -64, baseWidth: 4.4 }
const quay = { x: -2, z: -75, width: 22.3, depth: 13.3 }
export const channel = { crane, jetty, quay, gates: [-18, -46], halfWidth: 6, buoyRadius: .61 } as const

export function radius(angle: number, seed: number) {
  return 1 + 0.07 * Math.sin(3 * angle + seed) + 0.045 * Math.cos(7 * angle - seed)
}

const metre = { x: -23, z: -1, rx: 14.6, rz: 17, height: 2.25 }
const segments = 120
export const pocket = (a: number, centre: number, width: number) =>
  Math.exp(-(1 - Math.cos(a - centre)) / width ** 2)

export const homeCoast = {
  ...metre,
  outline: Array.from({ length: segments }, (_, i) => {
    const a = i * Math.PI * 2 / segments
    const shore = radius(a, metre.x) + .021 * Math.sin(14 * a) + .012 * Math.cos(21 * a + 1)
      - .125 * pocket(a, .56, .24) - .09 * pocket(a, -.42, .19) - .105 * pocket(a, 2.6, .29)
      + .078 * pocket(a, 1.18, .16) + .065 * pocket(a, -1.2, .18)
    return [metre.x + metre.rx * shore * Math.cos(a), metre.z + metre.rz * shore * Math.sin(a)]
  }),
} satisfies Coast

// Keep the construction order fixed for the seeded shoreline and rock meshes.
export const coasts: Coast[] = [
  homeCoast,
  { x: 19, z: 5, rx: 9.1, rz: 7.8, height: 1.75 },
  { x: 18, z: -24, rx: 8, rz: 7, height: 1.4 },
  { x: -24, z: -36, rx: 13, rz: 9.5, height: 3.2 },
  { x: -3, z: -90, rx: 26, rz: 17, height: 2.1 },
  { x: 56, z: -52, rx: 27, rz: 27, height: 6 },
  { x: -68, z: -47, rx: 26, rz: 32, height: 8 },
]

function berth<T extends DestinationId>(id: T, name: string, contentId: ContentId,
    x: number, z: number, dx: number, dz: number) {
  const yaw = Math.atan2(dx, -dz)
  return {
    id, name, contentId, enabled: false,
    position: { x, z }, dock: { x, z, yaw }, spawn: { x, z, yaw: Math.atan2(-dx, dz) },
    direction: { x: dx, z: dz }, approach: { x: x - dx * 9, z: z - dz * 9 },
    clearance: 4, interactionRadius: 9, exitRadius: 12,
    focus: { x: x + dx * 8, z: z + dz * 8 },
    marker: { x: x + dx * 5, z: z + dz * 5 },
    boundaries: { land: null, piers: [] },
  } as const
}

const projects = berth('projects', 'Project Island', 'projects', 0, crane.z, 0, -1)
export const world = {
  home: {
    ...berth('home', 'Home Harbour', 'about', 0, 0, 0, 1),
    // Midway between the end of the jetty and the first buoy pair.
    approach: { x: 0, z: -12.5 },
    enabled: true, dock: { x: 0, z: 0, yaw: 0 }, spawn: { x: 0, z: 0, yaw: 0 },
    focus: jetty.boathouse, marker: { x: jetty.edge - jetty.width / 2, z: 0 },
    boundaries: {
      land: coasts[0],
      piers: [
        [jetty.edge - jetty.width, -jetty.length / 2, jetty.edge, jetty.length / 2],
        [-12.6, -1.43, jetty.edge - jetty.width, 1.43],
        [-12.64, -4.66, -11, 1.46],
        [jetty.boathouse.x - 3.3, jetty.boathouse.z - 4.4, jetty.boathouse.x + 3.3, jetty.boathouse.z + 4.4],
      ],
    },
  },
  projects: {
    ...projects, enabled: true,
    // Extra metre aft for the outboard when departing south.
    spawn: { x: 0, z: projects.dock.z + 1, yaw: Math.PI },
    marker: { x: -5, z: quay.z + quay.depth / 2 }, focus: { x: 1.6, z: -72 },
    boundaries: {
      land: coasts[4],
      piers: [
        [quay.x - quay.width / 2, quay.z - quay.depth / 2, quay.x + quay.width / 2, quay.z + quay.depth / 2],
        [crane.x - crane.baseWidth / 2, crane.z - 6, crane.x + crane.baseWidth / 2, crane.z + 4],
      ],
    },
  },
  // The draft eastern and western berths were inside the existing headlands.
  technology: { ...berth('technology', 'Technology Island', 'skills', 20, -45, 1, 0),
    boundaries: { land: coasts[5], piers: [] } },
  experience: berth('experience', 'Experience Island', 'experience', 85, 35, 1, 0),
  'open-source': { ...berth('open-source', 'Open Source Island', 'open-source', -32, -40, -1, 0),
    boundaries: { land: coasts[6], piers: [] } },
  lighthouse: berth('lighthouse', 'Lighthouse Island', 'contact', -52, 46, 0, 1),
  // Reserve water inside the existing western and southern world limits.
  secret: berth('secret', 'Secret Island', 'exploration', -99, 55, -1, 0),
} as const satisfies { [K in DestinationId]: Destination & { id: K } }

export const destinations: readonly Destination[] = Object.values(world)

function distance(p: Point, d: Destination) {
  return Math.hypot(p.x - d.dock.x, p.z - d.dock.z)
}

export class DockZones {
  current: Destination | undefined
  private docks: readonly Destination[]

  constructor(docks = destinations) {
    this.docks = docks
  }

  update(p: Point) {
    const active = this.current
    if (active?.enabled && distance(p, active) < active.exitRadius) return active
    let nearest: Destination | undefined
    let best = Infinity
    for (const dock of this.docks) {
      if (!dock.enabled) continue
      const range = distance(p, dock)
      if (range <= dock.interactionRadius && (!nearest || range < best || (range === best && dock.id < nearest.id))) {
        nearest = dock
        best = range
      }
    }
    this.current = nearest
    return nearest
  }
}
