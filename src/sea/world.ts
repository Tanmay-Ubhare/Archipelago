import type { Pose } from './simulation'
import type { Coast } from './oceanFields'
import { content } from '../content/index.ts'
import { siteFrame } from './siteFrame.ts'
import { geographyCoasts } from './geography.ts'


export type DestinationId = 'home' | 'projects' | 'technology' | 'experience' | 'open-source' | 'lighthouse' | 'secret'
type ContentId = 'about' | 'projects' | 'skills' | 'experience' | 'open-source' | 'contact' | 'exploration'
type Point = Readonly<Pick<Pose, 'x' | 'z'>>
type Footprint = readonly [west: number, north: number, east: number, south: number]
type CameraPoint = readonly [x: number, y: number, z: number]
type ExhibitFrame = Readonly<{ eye: CameraPoint; target: CameraPoint }>
const consoleFrame: ExhibitFrame = { eye: [0, 3.47, 6.45], target: [0, 3.47, 0] }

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
  // Local to the physical exhibit, or absolute if the exhibit is in world space.
  camera?: ExhibitFrame
  boundaries: { readonly land: Coast | null; readonly piers: readonly Footprint[] }
}>

const jetty = { edge: -4, length: 12, width: 2.65, boathouse: { x: -16.2, z: 5.86 } }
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

export const lightCoast = {
  x:-74,z:46,rx:14,rz:12,height:4,
  outline:Array.from({length:80},(_,i)=>{
    const a=i*Math.PI/40
    const r=radius(a,7)+.032*Math.sin(17*a)-.17*pocket(a,0,.32)-.13*pocket(a,2,.22)
    return [-74+14*r*Math.cos(a),46+12*r*Math.sin(a)]
  }),
} satisfies Coast

// Share the scalloped waterline with the beach mesh, mask and hull boundary.
export function sampleCoastRadius(a: number) {
  return .91 + .080 * Math.cos(2*a - .45) + .050 * Math.sin(3*a + .75)
    - .145 * pocket(a,2.35,.52) - .115 * pocket(a,-.78,.48)
    + .029 * Math.cos(7*a + .64) + .018 * Math.sin(11*a - .36) + .01 * Math.cos(17*a)
}

export const sampleIslandCoast = {
  x: 22.0, z: -25.4, rx: 12.2, rz: 11.0, height: 3.4,
  outline: Array.from({ length: 128 }, (_, i) => {
    const a = i * Math.PI * 2 / 128
    const r = sampleCoastRadius(a)
    return [22.0 + 12.2 * r * Math.cos(a), -25.4 + 11.0 * r * Math.sin(a)]
  }),
} satisfies Coast

export const nearRightCoast = {
  x: 19, z: 5, rx: 9.1, rz: 7.8, height: 3.4,
  outline: Array.from({ length: 48 }, (_, i) => {
    const a = i * Math.PI * 2 / 48
    const r = .92 + .07 * Math.cos(2 * a + .4) + .05 * Math.sin(3 * a - .7) - .18 * pocket(a, -2.55, .28)
    return [19 + 9.1 * r * Math.cos(a), 5 + 7.8 * r * Math.sin(a)]
  }),
} satisfies Coast

export const nwChannelCoast = {
  x: -24, z: -36, rx: 13, rz: 9.5, height: 5.2,
  outline: Array.from({ length: 56 }, (_, i) => {
    const a = i * Math.PI * 2 / 56
    const r = .92 + .08 * Math.sin(2 * a - .5) + .06 * Math.cos(3 * a + .8) - .19 * pocket(a, .62, .26) - .14 * pocket(a, -2.1, .25)
    return [-24 + 13 * r * Math.cos(a), -36 + (Math.sin(a)>0?6.2:9.5) * r * Math.sin(a)]
  }),
} satisfies Coast

// Keep the construction order fixed for the seeded shoreline and rock meshes.
export const labFrame=siteFrame(49,-52)
export const yardFrame=siteFrame(0,-19)
export const originalCoasts: Coast[] = [
  homeCoast,
  nearRightCoast,
  sampleIslandCoast,
  nwChannelCoast,
  { x:-3,z:-86,rx:15,rz:10,height:1.45,outline:[[-18,-96],[12,-96],[12,-76],[-18,-76]] },
  { ...labFrame.point(56,-52), rx: 27, rz: 27, height: 6 },
  { ...yardFrame.point(-68,-47), rx: 26, rz: 32, height: 8 },
]
export const authorityCoast = {
  x:86,z:35,rx:13,rz:11,height:2.45,
  outline:Array.from({length:68},(_,i)=>{
    const a=i*Math.PI/34
    const r=radius(a,28)-.12*pocket(a,Math.PI,.33)+.021*Math.sin(13*a)
    return [86+13*r*Math.cos(a),35+11*r*Math.sin(a)]
  }),
} satisfies Coast
export const authorityFrame = siteFrame(-31, -151)
export const lighthouseFrame = siteFrame(35, 69, -1)
const placedLightCoast = lighthouseFrame.coast(lightCoast)
const placedAuthorityCoast = authorityFrame.coast(authorityCoast)
export const coasts: Coast[] = [...originalCoasts, placedLightCoast, placedAuthorityCoast, ...geographyCoasts]

function placeDestination<T extends DestinationId>(source: Destination & { id: T },
    frame: ReturnType<typeof siteFrame>, land: Coast) {
  return {
    ...source,
    position: frame.place(source.position), dock: frame.pose(source.dock), spawn: frame.pose(source.spawn),
    approach: frame.place(source.approach), focus: frame.place(source.focus), marker: frame.place(source.marker),
    direction: frame.yaw ? { x: -source.direction.x, z: -source.direction.z } : source.direction,
    boundaries: { land, piers: source.boundaries.piers.map(frame.rectangle) },
  }
}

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
export const projectDisplay = { x: 1.6, y: 5.18, z: -72, width: 12, height: 6.4 } as const
export const authoritySource = {
  ...berth('experience','Port Authority Island','experience',63,35,1,0),
  enabled:content.roles.length>0, spawn:{x:60.5,z:35,yaw:Math.PI/2},
  focus:{x:74.3,z:37.48},marker:{x:68,z:31},
  camera:consoleFrame,
  boundaries:{land:authorityCoast,piers:[[67.5,30.1,78.5,39.9],[69,39.9,71.6,45]]},
} as const satisfies Destination
export const lighthouseSource = {
  ...berth('lighthouse', 'Lighthouse Island', 'contact', -52, 46, -1, 0),
  enabled:true, spawn:{x:-49.5,z:46,yaw:-Math.PI/2},
  focus:{x:-60.3,z:44.65}, marker:{x:-57,z:43},
  camera:{eye:[0,2.96,3.65],target:[0,2.96,0]},
  boundaries:{land:lightCoast,piers:[[-65,42.5,-56.5,49.5],[-58,49.5,-56.5,55]]},
} as const satisfies Destination
export const labSource = {
    ...berth('technology', 'Technology Observatory', 'skills', 52, -15, 0, -1),
    enabled: true, spawn: { x: 52, z: -12.5, yaw: 0 },
    focus: { x: 49.1, z: -23.5 }, marker: { x: 48, z: -20 },
    camera: consoleFrame,
    boundaries: { land: coasts[5], piers: [[46,-31,58,-19.5]] },
} as const satisfies Destination
export const yardSource = {
    ...berth('open-source','Open Source Shipyard','open-source',-64,-4,0,-1),
    enabled:content.contributions.length>0, spawn:{x:-64,z:-1.5,yaw:0},
    focus:{x:-65.15,z:-13}, marker:{x:-59.7,z:-9.2},
    camera:consoleFrame,
    boundaries:{land:coasts[6],piers:[[-71,-24,-57,-8.5],[-57,-13.4,-53,-11.3],[-84,-22,-71,-10.4]]},
} as const satisfies Destination
export const world = {
  home: {
    ...berth('home', 'Home Harbour', 'about', 0, 0, 0, 1),
    // Midway between the end of the jetty and the first buoy pair.
    approach: { x: 0, z: -12.5 },
    enabled: true, dock: { x: 0, z: 0, yaw: 0 }, spawn: { x: 0, z: 0, yaw: 0 },
    focus: {x:-11.62,z:0}, marker: { x: jetty.edge - jetty.width / 2, z: 0 },
    boundaries: {
      land: coasts[0],
      piers: [
        [jetty.edge - jetty.width, -jetty.length / 2, jetty.edge, jetty.length / 2],
        [-12.6, -1.43, jetty.edge - jetty.width, 1.43],
        [-12.64, -4.66, -11, 2.48], [-17.6,-7.7,-12.5,-2.5], [3.38,-1.84,4.86,5.44],
        [jetty.boathouse.x - 3.3, jetty.boathouse.z - 4.4, jetty.boathouse.x + 3.3, jetty.boathouse.z + 4.4],
      ],
    },
  },
  projects: {
    ...projects, enabled: true,
    // Extra metre aft for the outboard when departing south.
    spawn: { x: 0, z: projects.dock.z + 1, yaw: Math.PI },
    marker: { x: -5, z: quay.z + quay.depth / 2 }, focus: projectDisplay,
    camera: {
      eye: [projectDisplay.x, projectDisplay.y, projectDisplay.z + 11],
      target: [projectDisplay.x, projectDisplay.y, projectDisplay.z],
    },
    boundaries: {
      land: coasts[4],
      piers: [
        [quay.x - quay.width / 2, quay.z - quay.depth / 2, quay.x + quay.width / 2, quay.z + quay.depth / 2],
        [crane.x - crane.baseWidth / 2, crane.z - 6, crane.x + crane.baseWidth / 2, crane.z + 4],
      ],
    },
  },
  technology: placeDestination(labSource, labFrame, coasts[5]),
  experience: placeDestination(authoritySource, authorityFrame, placedAuthorityCoast),
  'open-source': placeDestination(yardSource, yardFrame, coasts[6]),
  lighthouse: placeDestination(lighthouseSource, lighthouseFrame, placedLightCoast),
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
