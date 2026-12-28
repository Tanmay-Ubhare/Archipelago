import { Group } from 'three'
import type { Boundaries } from './collisions'
import { Geometry, randomSequence, type Point } from './geometry'
import { radius, type Coast } from './water'
import { originalCoasts as coasts } from './world'
import { addHomeShore } from './homeShore'
export { coasts } from './world'

const stone = [0x76483c, 0x914f3d, 0x805549, 0x5c4b47, 0xa5694a]
const shrub = [0x285e48, 0x327257, 0x67944a, 0x809f4a, 0x417d50]

function island(shape: Geometry, land: Coast, random: () => number, bounds: Boundaries) {
  const { x, z, rx, rz, height } = land
  const port = land === coasts[4]
  const count = 48
  const ring = (scale: number, y: number, scatter: number) =>
    Array.from({ length: count }, (_, i): Point => {
      const a = i * Math.PI * 2 / count
      const r = radius(a, x) * scale
      return [x + rx * r * Math.cos(a), y + random() * scatter, z + rz * r * Math.sin(a)]
    })
  const rings = [
    ring(1.06, -0.65, 0), ring(1, 0.04, 0.06), ring(0.96, 0.24, 0.08),
    ring(0.84, 0.55, 0.2), ring(0.78, height * 0.91, 0.1),
    ring(0.74, height, 0.06), ring(0.5, height, 0.1),
  ]
  const bands = [0xc29b72, 0xd1aa78, 0xf5d6a1, 0x914f3d, 0x89a753, 0x7d9e49]
  // Cut the inland terrace under the apron, leaving the shared waterline intact.
  if (port) for (const row of rings.slice(4)) {
    for (const point of row) {
      if (point[0] > -15 && point[0] < 11 && point[2] > -83) point[1] = 1.32
    }
  }
  bounds.shore(rings[1])
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    bands.forEach((color, k) => {
      const a = rings[k]
      const b = rings[k + 1]
      if (port && k === 3) {
        const seam = (n: number): Point => [
          a[n][0] * .63 + b[n][0] * .37, 1.03 + .13 * Math.sin(n * 1.7),
          a[n][2] * .63 + b[n][2] * .37,
        ]
        shape.face(stone[i % 3], a[i], a[j], seam(j), seam(i))
        shape.face(stone[1 + i % 2], seam(i), seam(j), b[j], b[i])
      } else shape.face(k === 3 ? stone[i % 3] : color, a[i], a[j], b[j], b[i])
    })
    shape.face(0x7f9b45, rings[6][i], rings[6][j], [x, height, z])
  }

  for (let i = 0; i < 24; i++) {
    const a = i * 2.4
    const u = rx * radius(a, x) * Math.cos(a)
    const v = rz * radius(a, x) * Math.sin(a)
    if (i % 3 !== 0) {
      const bx = x + u * (0.92 + random() * 0.16)
      const bz = z + v * (0.92 + random() * 0.16)
      const size = 0.45 + random() * Math.min(height, 1.7)
      for (let j = 0; j < 4; j++) {
        const r = size / (1 + j * 0.65)
        const h = r * (0.65 + random() * 0.52)
        const rotation: Point = [0.18, random() * 3, random() * 0.67]
        if (port && bx > -16 && bz > -83) continue
        shape.rock([bx + Math.cos(j) * j * r, 0.09, bz + Math.sin(j) * j * r],
          [r * 1.2, h, r], stone[(i + j) % 5], rotation)
      }
    }
    for (let j = 0; j < 3; j++) {
      const r = (0.55 + random() * 0.83) * Math.min(2, rx / 10)
      const h = r * (0.65 + random())
      const sx = x + u * (0.52 + j * 0.1), sz = z + v * (0.52 + j * 0.1)
      if (port && sx > -17 && sz > -91 && sx < 10) continue
      shape.rock([sx, height, sz], [r, h, r], shrub[(i + j) % shrub.length], [0, i, 0.25])
    }
  }
}

export function makePalm(shape: Geometry, x: number, y: number, z: number, height: number, lean: number) {
  const random = randomSequence(Math.round((x + z) * 100))
  let crown: Point = [x, y - 0.55, z]
  for (let i = 1; i <= 7; i++) {
    const t = i / 7
    const joint: Point = [x + lean * t * (2 - t), y + height * t, z + t * 0.65]
    shape.post(crown, joint, height * (0.038 - t * 0.019), i % 2 ? 0x955e38 : 0x805136)
    crown = joint
  }
  const [cx, cy, cz] = crown
  const greens = [0x236849, 0x348455, 0x508f45, 0x72a344]
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4 + x
    const dx = Math.cos(angle)
    const dz = Math.sin(angle)
    const span = height * (0.41 + 0.12 * random())
    const rise = i / 12 * 0.85
    function leaf(t: number, w: number): Point {
      const lift = t * (0.89 + rise - 1.35 * t) - 0.55 * Math.abs(w)
      return [cx + span * (dx * t - dz * w), cy + span * lift, cz + span * (dz * t + dx * w)]
    }
    for (const side of [-1, 1]) {
      const color = greens[Math.floor(i / 4) + (side === 1 ? 1 : 0)]
      const edge = leaf(0.43, side * 0.16)
      shape.face(color, crown, edge, leaf(0.43, 0))
      shape.face(color, leaf(0.43, 0), edge, leaf(0.76, side * 0.108), leaf(0.76, 0))
      shape.face(color, leaf(0.76, 0), leaf(0.76, side * 0.108), leaf(1, 0))
    }
  }
}

export function addIslands(near: Geometry, far: Geometry, bounds: Boundaries) {
  addHomeShore(near, bounds)
  // Resume the original seed immediately after the old Home mesh so the
  // other islands, outcrops and backdrop retain their exact placements.
  const random = randomSequence(3603463767)
  coasts.slice(1).forEach((land, i) => island(i === 0 ? near : far, land, random, bounds))
  // Small outcrops break the continuous laterite banks on the outer shores.
  for (const land of coasts.slice(5)) {
    const direction = land.x < 0 ? 1 : -1
    for (let i = 0; i < 32; i++) {
      const a = i * 0.083
      const r = radius(direction === 1 ? a : Math.PI - a, land.x)
      const x = land.x + direction * land.rx * r * Math.cos(a) * 0.84
      const z = land.z + land.rz * r * Math.sin(a) * 0.84
      const size = 0.95 + random() * 2.75
      far.rock([x, 0.7, z], [size, size * 1.2, size], stone[i % 5], [0.2, a, 0.18])
    }
  }
  for (const [x, z] of [[-12.6, 4.75], [-13, -6.8], [-14.3, 2.3], [13.4, 3.75]]) {
    const ground = x < 0 ? 2.22 : 1.74
    for (let i = 0; i < 8; i++) {
      const r = 0.28 + random() * 0.63
      near.rock([x + Math.cos(i) * r, ground, z + Math.sin(i) * r],
        [r, r * 0.82, r], shrub[i % 5], [0, i, 0.3])
    }
  }
  const palms: Group[] = []
  function palm(zone: Geometry, x: number, y: number, z: number, height: number, lean: number) {
    const tree = new Geometry()
    makePalm(tree, x, y, z, height, lean)
    const pivot = new Group()
    pivot.position.set(x, y, z)
    const model = tree.build('Palm', zone === near)
    model.position.copy(pivot.position).negate()
    pivot.add(model)
    palms.push(pivot)
  }
  palm(near, 13.6, 1.75, 3.6, 6.3, -2.4)
  palm(near, 15.5, 1.75, 2.2, 4.9, -1.1)
  palm(near, 13, 1.75, 6.5, 4.1, -1.8)
  palm(far, 13.3, 1.4, -22.5, 6.4, -2.4)
  palm(far, 15, 1.4, -23, 4, 0.5)
  palm(far, 17, 1.4, -26, 5, 1.4)
  palm(far, -17, 3.2, -33, 6.5, 1.9)
  palm(far, -20, 3.2, -35, 5, -0.4)
  // Keep the gantry silhouette clear of tall palms on the project island.
  palm(far, -21, 2.1, -89, 5.1, -1.7)
  palm(far, 12, 2.1, -87, 6.8, 1.6)
  palm(far, 14.5, 2.1, -88, 4.5, 0.65)
  for (const land of coasts.slice(5)) {
    for (let i = 0; i < 10; i++) {
      const x = land.x + (random() - 0.5) * land.rx * 1.3
      palm(far, x, land.height, land.z + random() * 5, 4 + random() * 5, random() * 3 - 1.5)
    }
  }

  // Overlapping forested headlands and the hazier, higher ridge beyond the harbour.
  for (let i = 0; i < 38; i++) {
    const x = (i % 19 - 9) * 19
    const z = (i < 19 ? -110 : -146) + random() * 9
    const valley = Math.min(1, Math.abs(x) / 65)
    const h = (i < 19 ? 6 : 10) + (10 + random() * 11) * valley
    far.rock([x, -3, z], [22 + random() * 11, h, 15], i < 19 ? 0x386d65 : 0x47646c,
      [0.07, random() * 0.34, random() * 0.19])
  }
  return palms
}
