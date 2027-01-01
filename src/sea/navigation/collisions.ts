import type { Pose } from './simulation'
import type { Destination } from '../world/world'

// [forward, starboard, radius] in metres, from the swivelling outboard to the stem.
// The two transom corners need their own contacts to avoid a bulbous stern.
export const hull = [
  [-2.77, 0, .55], [-2.03, -.46, .47], [-2.03, .46, .47],
  [-1.74, 0, .96], [-1.15, 0, .99], [-.55, 0, 1.01], [.05, 0, 1.01],
  [.65, 0, .98], [1.18, 0, .89], [1.65, 0, .72], [2.02, 0, .45],
] as const
const reach = Math.max(...hull.map(([f, s, r]) => Math.hypot(f, s) + r))
export const limits = [-304, -195, 143, 73] as const
type Edge = { x: number; z: number; dx: number; dz: number; length2: number; radius: number; beach: boolean }
type Ring = readonly [number, number, number][]
const cell = 6
const shallows = .75
const key = (x: number, z: number) => x + 1024 * z
const blankContact = () => ({ x: 0, z: 0, nx: 0, nz: 0 })

export class Boundaries {
  private edges: Edge[] = []
  private grid = new Map<number, Edge[]>()
  private interiors = new Map<number, Ring[]>()
  private hit = blankContact()
  private depth = 0
  private resistance = 0
  readonly contacts = Array.from({ length: 8 }, blankContact)
  contactCount = 0

  get footprints(): readonly Readonly<Edge>[] {
    return this.edges
  }

  constructor() {
    this.rectangle(...limits, false)
  }

  // Expand static footprints at construction so each query visits just one cell.
  private edge(x: number, z: number, dx: number, dz: number, radius: number, beach = false) {
    const edge = { x, z, dx, dz, length2: dx * dx + dz * dz, radius, beach }
    this.edges.push(edge)
    const pad = reach + radius + shallows
    const left = Math.floor((Math.min(x, x + dx) - pad) / cell)
    const north = Math.floor((Math.min(z, z + dz) - pad) / cell)
    const right = Math.floor((Math.max(x, x + dx) + pad) / cell)
    const south = Math.floor((Math.max(z, z + dz) + pad) / cell)
    for (let i = left; i <= right; i++) {
      for (let j = north; j <= south; j++) {
        const id = key(i, j)
        if (!this.grid.has(id)) this.grid.set(id, [])
        this.grid.get(id)!.push(edge)
      }
    }
  }

  circle(x: number, z: number, radius: number) {
    this.edge(x, z, 0, 0, radius)
  }

  // Allow 2 m for the mast, heave and pitch. Share exclusions with the route planner.
  span(left:number,north:number,right:number,south:number,clearance:number) {
    if(clearance<2)this.rectangle(left,north,right,south)
  }

  rectangle(left: number, north: number, right: number, south: number, solid = true) {
    const ring: Ring = [[left,0,north], [right,0,north], [right,0,south], [left,0,south]]
    this.outline(ring, 0, solid)
  }

  shore(ring: Ring) {
    this.outline(ring, .07, true, true)
  }

  outline(ring: Ring, radius = 0, solid = true, beach = false) {
    if (solid && ring.length) {
      let west=Infinity, east=-Infinity, north=Infinity, south=-Infinity
      for(const [x,,z] of ring){
        west=Math.min(west,x)
        east=Math.max(east,x)
        north=Math.min(north,z)
        south=Math.max(south,z)
      }
      for(let i=Math.floor(west/cell);i<=Math.floor(east/cell);i++){
        for(let j=Math.floor(north/cell);j<=Math.floor(south/cell);j++){
          const id=key(i,j)
          let rings=this.interiors.get(id)
          if(!rings)this.interiors.set(id,rings=[])
          rings.push(ring)
        }
      }
    }
    ring.forEach(([x, , z], i) => {
      const [nextX, , nextZ] = ring[(i + 1) % ring.length]
      this.edge(x, z, nextX - x, nextZ - z, radius, beach)
    })
  }

  // Find the deepest contact. The next pass rechecks neighbours after correction.
  private probe(pose: Pose, margin = 0) {
    this.depth = 0
    const nearby = this.grid.get(key(Math.floor(pose.x / cell), Math.floor(pose.z / cell)))
    if (!nearby) return false
    const sin = Math.sin(pose.yaw), cos = Math.cos(pose.yaw)
    for (let i = 0; i < nearby.length; i++) {
      const e = nearby[i]
      const x = pose.x - e.x, z = pose.z - e.z
      const buffer = e.beach ? shallows : margin
      const range = reach + e.radius + buffer
      if (Math.abs(x) > range + Math.abs(e.dx) || Math.abs(z) > range + Math.abs(e.dz)) continue
      for (let j = 0; j < hull.length; j++) {
        const circle = hull[j]
        const a = x + circle[0] * sin + circle[1] * cos
        const b = z - circle[0] * cos + circle[1] * sin
        const t = e.length2 ? Math.min(1, Math.max(0, (a * e.dx + b * e.dz) / e.length2)) : 0
        const dx = a - e.dx * t, dz = b - e.dz * t
        const d2 = dx * dx + dz * dz
        const radius = circle[2] + e.radius
        if (d2 >= (radius + buffer) ** 2) continue
        const distance = Math.sqrt(d2)
        if (e.beach) this.resistance = Math.max(this.resistance, 1 - Math.max(0, distance - radius) / shallows)
        const depth = radius + margin - distance
        if (depth <= this.depth) continue
        this.depth = depth
        const hit = this.hit
        hit.nx = distance ? dx / distance : 1
        hit.nz = distance ? dz / distance : 0
        hit.x = e.x + e.dx * t + hit.nx * e.radius
        hit.z = e.z + e.dz * t + hit.nz * e.radius
      }
    }
    return this.depth > 0
  }

  // Recovery can begin inside solid land. Edge distance alone cannot detect that.
  clear(pose: Pose, margin = 0) {
    const { x, z, yaw } = pose
    if (!Number.isFinite(x + z + yaw) || x <= limits[0] || z <= limits[1] ||
        x >= limits[2] || z >= limits[3] || this.probe(pose, margin)) return false
    const rings=this.interiors.get(key(Math.floor(x/cell),Math.floor(z/cell)))
    if(!rings)return true
    for (const ring of rings) {
      let inside = false
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i], b = ring[j]
        if ((a[2] > z) !== (b[2] > z) && x < a[0] + (z - a[2]) * (b[0] - a[0]) / (b[2] - a[2])) inside = !inside
      }
      if (inside) return false
    }
    return true
  }

  private settle(pose: Pose) {
    for (let pass = 0; pass < 8; pass++) {
      if (!this.probe(pose)) return true
      const h = this.hit
      if (this.contactCount < this.contacts.length) Object.assign(this.contacts[this.contactCount++], h)
      pose.x += h.nx * (this.depth + .00001)
      pose.z += h.nz * (this.depth + .00001)
    }
    return false
  }

  resolve = (start: Pose, end: Pose) => {
    this.contactCount = 0
    this.resistance = 0
    // Bound travel of every circle, including the stern swinging during a turn.
    const distance = Math.hypot(end.x - start.x, end.z - start.z) + reach * Math.abs(end.yaw - start.yaw)
    const steps = Math.max(1, Math.ceil(distance / .12))
    const dx = (end.x - start.x) / steps, dz = (end.z - start.z) / steps
    const turn = (end.yaw - start.yaw) / steps
    Object.assign(end, start)
    for (let i = 0; i < steps; i++) {
      const x = end.x, z = end.z, yaw = end.yaw
      end.x += dx
      end.z += dz
      end.yaw += turn
      if (this.settle(end)) continue
      // In a pinch, allow backing out even if the attempted rotation cannot fit.
      end.x = x + dx
      end.z = z + dz
      end.yaw = yaw
      if (turn && this.settle(end)) continue
      end.x = x
      end.z = z
      break
    }
    return this.resistance
  }
}

export function safeSpawn(position: Pose, docks: readonly Destination[], bounds: Boundaries) {
  let best: Destination | undefined
  let nearest = Infinity
  for (const dock of docks) {
    if (!dock.enabled) continue
    const spawn = dock.spawn
    const distance = Math.hypot(spawn.x - position.x, spawn.z - position.z)
    if (best && distance >= nearest) continue
    const test = { ...spawn }
    let valid = true
    for (let d = 0; d <= dock.clearance; d += .25) {
      test.x = spawn.x + Math.sin(spawn.yaw) * d
      test.z = spawn.z - Math.cos(spawn.yaw) * d
      if (!bounds.clear(test, .15)) {
        valid = false
        break
      }
    }
    if (valid) {
      nearest = distance
      best = dock
    }
  }
  return best?.spawn
}
