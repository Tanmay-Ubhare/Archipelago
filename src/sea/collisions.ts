import type { Pose } from './simulation'

// Overlapping waterline circles from outboard to bow, fitted to the 6.6 m launch.
const hull = [[-2.65, 1.42], [-1.65, 1.38], [-0.55, 1.38], [0.55, 1.36], [1.55, 1.2], [2.32, 1.01]]
type Edge = { x: number; z: number; dx: number; dz: number; length2: number; radius: number }

export class Boundaries {
  private edges: Edge[] = []

  constructor() {
    // Leave turning room past the two outer islands and stop before the northern ridge.
    this.rectangle(-110, -84, 110, 64)
  }

  private edge(x: number, z: number, dx: number, dz: number, radius: number) {
    this.edges.push({ x, z, dx, dz, length2: dx * dx + dz * dz, radius })
  }

  circle(x: number, z: number, radius: number) {
    this.edge(x, z, 0, 0, radius)
  }

  rectangle(left: number, north: number, right: number, south: number) {
    this.edge(left, north, right - left, 0, 0)
    this.edge(left, south, right - left, 0, 0)
    this.edge(left, north, 0, south - north, 0)
    this.edge(right, north, 0, south - north, 0)
  }

  shore(ring: [number, number, number][]) {
    ring.forEach(([x, , z], i) => {
      const [nextX, , nextZ] = ring[(i + 1) % ring.length]
      this.edge(x, z, nextX - x, nextZ - z, 0.13)
    })
  }

  private separate(pose: Pose) {
    const sin = Math.sin(pose.yaw)
    const cos = Math.cos(pose.yaw)
    let depth = 0, nx = 0, nz = 0
    for (const edge of this.edges) {
      const x = pose.x - edge.x
      const z = pose.z - edge.z
      const reach = 4.2 + edge.radius
      if (Math.abs(x) > reach + Math.abs(edge.dx) || Math.abs(z) > reach + Math.abs(edge.dz)) continue
      for (const [offset, radius] of hull) {
        const a = x + offset * sin
        const b = z - offset * cos
        const t = edge.length2 ? Math.min(1, Math.max(0, (a * edge.dx + b * edge.dz) / edge.length2)) : 0
        const dx = a - edge.dx * t
        const dz = b - edge.dz * t
        const distance = Math.hypot(dx, dz)
        const penetration = radius + edge.radius - distance
        if (penetration > depth && distance > 0) {
          depth = penetration
          nx = dx / distance
          nz = dz / distance
        }
      }
    }
    // Only remove inward displacement, leaving the tangential component free.
    if (!depth) return false
    pose.x += nx * (depth + 0.0001)
    pose.z += nz * (depth + 0.0001)
    return true
  }

  resolve = (start: Pose, end: Pose) => {
    // At boost a tick covers at most 22 cm. Split further for very close corners.
    const steps = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / 0.16))
    const dx = (end.x - start.x) / steps
    const dz = (end.z - start.z) / steps
    const turn = (end.yaw - start.yaw) / steps
    Object.assign(end, start)
    for (let i = 0; i < steps; i++) {
      const safe = { ...end }
      end.x += dx
      end.z += dz
      end.yaw += turn
      for (let pass = 0; pass < 8; pass++) {
        if (!this.separate(end)) break
        if (pass === 7) {
          Object.assign(end, safe)
          return
        }
      }
    }
  }
}
