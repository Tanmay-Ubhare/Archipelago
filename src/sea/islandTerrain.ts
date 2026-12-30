import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  ShapeUtils, Vector2, Vector3,
} from 'three'
import type { Boundaries } from './collisions'
import type { Coast } from './oceanFields'
import type { WindUniform } from './foliage'
import { Geometry, randomSequence, type Point } from './geometry'
import { GroundCoverBuilder, patchDensity } from './groundCover'
import { addRockCluster, coastalRockPalette } from './rockKit'
import { radius, originalCoasts } from './world'

type Triangle = readonly [number, number, number]

function distanceToRing(x: number, z: number, ring: readonly (readonly [number, number])[]) {
  let best = Infinity
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i]
    const [bx, bz] = ring[(i + 1) % ring.length]
    const dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2)
  }
  return Math.sqrt(best)
}

export type IslandProfile = {
  hillX: number
  hillZ: number
  hillSpread: number
  peak: number
  coveAngle: number
  stepHeight: number
  pad?: (x: number, z: number, y: number) => number
  clearZone?: (x: number, z: number) => boolean
}

export function buildLookout(g: Geometry, x: number, y: number, z: number, yaw: number) {
  const timber = 0x6b442b, plank = 0x9b6b43, roof = 0xb55333, brass = 0xd69a4b
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const at = (lx: number, ly: number, lz: number): Point => [
    x + lx * cos - lz * sin, y + ly, z + lx * sin + lz * cos,
  ]
  for (const sx of [-.68, .68]) for (const sz of [-.68, .68]) {
    g.post(at(sx, -.25, sz), at(sx, 2.35, sz), .085, timber)
  }
  g.beveledBox(at(0, 1.05, 0), [1.62, .16, 1.62], plank, [0, yaw, 0])
  for (const side of [-1, 1]) {
    g.box(at(0, 1.48, side * .74), [1.46, .08, .08], timber, [0, yaw, 0])
    g.box(at(side * .74, 1.48, 0), [.08, .08, 1.46], timber, [0, yaw, 0])
  }
  g.beveledBox(at(0, 2.42, 0), [1.95, .14, 1.95], roof, [0, yaw, 0])
  g.beveledBox(at(0, 2.60, 0), [1.25, .24, 1.25], roof, [0, yaw, 0])
  g.rock(at(0, 2.86, 0), [.13, .16, .13], brass, [0, yaw, 0])
}

export function buildSeaStack(g: Geometry, x: number, y: number, z: number, random: () => number) {
  const palette = [0x8b4f3b, 0x9d5e45, 0x774335, 0xad6e4d]
  g.rock([x, y + .65, z], [1.45, 1.55, 1.35], palette[0], [.12, .5, .08], 1)
  g.rock([x + .12, y + 2.05, z - .08], [1.02, 1.45, .95], palette[1], [-.08, 1.7, .14], 5)
  g.rock([x - .08, y + 3.28, z + .06], [.66, 1.05, .62], palette[3], [.16, 2.8, -.1], 1)
  g.rock([x - 1.25, y + .45, z + .65], [.92, 1.12, .88], palette[2], [.18, .9, -.22], 2)
  g.rock([x - 1.15, y + 1.42, z + .55], [.58, .85, .56], palette[0], [.1, 2.1, -.15], 0)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + random() * .5
    g.rock([x + Math.cos(a) * 1.4, y - .05, z + Math.sin(a) * 1.4], [.55, .45, .52], palette[i % 4], [.2, a, .1], i)
  }
}

export function buildSculptedIsland(
  land: Coast,
  profile: IslandProfile,
  bounds: Boundaries,
  rocks: Geometry,
  cover: GroundCoverBuilder | undefined,
  low: boolean,
  seed: number,
  maxEdge = 2.4,
) {
  const random = randomSequence(seed)
  const ring = land.outline ?? Array.from({ length: 48 }, (_, i) => {
    const a = i * Math.PI * 2 / 48
    const r = radius(a, land.x)
    return [land.x + land.rx * r * Math.cos(a), land.z + land.rz * r * Math.sin(a)] as const
  })
  bounds.shore(ring.map(([x, z]) => [x, 0, z]))

  const plan = ring.map(([x, z]) => new Vector2(x, z))
  const boundaryCount = plan.length
  const pending = ShapeUtils.triangulateShape(plan, []).map(([a, b, c]): Triangle => [a, b, c])
  const faces: Triangle[] = []
  const midpoints = new Map<number, number>()
  const edgeLimit = (low ? maxEdge * 1.35 : maxEdge) ** 2

  while (pending.length) {
    let [a, b, c] = pending.pop()!
    const ab = plan[a].distanceToSquared(plan[b])
    const bc = plan[b].distanceToSquared(plan[c])
    const ca = plan[c].distanceToSquared(plan[a])
    if (Math.max(ab, bc, ca) <= edgeLimit) {
      faces.push([a, c, b])
      continue
    }
    if (bc > ab && bc >= ca) [a, b, c] = [b, c, a]
    else if (ca > ab) [a, b, c] = [c, a, b]
    const key = Math.min(a, b) * 65536 + Math.max(a, b)
    let m = midpoints.get(key)
    if (m === undefined) {
      m = plan.length
      midpoints.set(key, m)
      plan.push(plan[a].clone().lerp(plan[b], .5))
    }
    pending.push([a, m, c], [m, b, c])
  }

  // Outward underwater sand skirt sloping smoothly below wave troughs.
  const skirtStart = plan.length
  const cx = land.x, cz = land.z
  for (let i = 0; i < boundaryCount; i++) {
    const p = plan[i]
    const dir = new Vector2(p.x - cx, p.y - cz).normalize()
    plan.push(new Vector2(p.x + dir.x * 1.65, p.y + dir.y * 1.65))
  }
  for (let i = 0; i < boundaryCount; i++) {
    const next = (i + 1) % boundaryCount
    faces.push([i, next, skirtStart + next], [i, skirtStart + next, skirtStart + i])
  }

  const sampleAt = (x: number, z: number) => {
    const d = distanceToRing(x, z, ring)
    const angle = Math.atan2(z - cz, x - cx)
    const cove = Math.exp(-((1 - Math.cos(angle - profile.coveAngle)) / .20))
    const beachWidth = 1.05 + .95 * cove
    const beachRise = .42 * Math.min(1, d / beachWidth)
    const inland = Math.max(0, d - beachWidth * .72)
    const hx = x - profile.hillX, hz = z - profile.hillZ
    const hill = profile.peak * Math.exp(-(hx * hx + hz * hz) / profile.hillSpread)
    const basePlateau = land.height * .52 * Math.min(1, inland / 3.2)
    const raw = beachRise + Math.min(1, inland / 1.5) * (hill + basePlateau) * .88
    const ripple = .18 * Math.sin(x * .34 + z * .27) + .11 * Math.cos(x * .62 - z * .48)
    const cliffMask = Math.max(0, Math.min(1, .68 - .52 * cove + .22 * Math.sin(angle * 2 + .7)))
    const step = profile.stepHeight
    const level = Math.floor(raw / step)
    const frac = (raw - level * step) / step
    const stepped = (level + (frac < .54 ? frac * .44 : .24 + (frac - .54) / .46 * .76)) * step
    let y = raw + (stepped - raw) * cliffMask + Math.min(1, inland / 2) * ripple
    if (profile.pad) y = profile.pad(x, z, y)
    return { y, d, cove }
  }

  const heights = plan.map((p, idx) => {
    if (idx >= skirtStart) return { y: -.88, d: -1.65, cove: 0 }
    if (idx < boundaryCount) return { y: .03, d: 0, cove: 0 }
    return sampleAt(p.x, p.y)
  })

  const positions: number[] = []
  const colors: number[] = []
  const wetSand = new Color(0xc9703c)
  const drySand = new Color(0xff8c42)
  const cliffColors = [new Color(0x9a5b45), new Color(0xad684b), new Color(0x884c38)]
  const oliveColors = [new Color(0x6b7b34), new Color(0x76873a), new Color(0x60702e)]
  const va = new Vector3(), vb = new Vector3(), vc = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), fn = new Vector3()
  const tint = new Color()

  for (let f = 0; f < faces.length; f++) {
    const [ia, ib, ic] = faces[f]
    const pa = plan[ia], pb = plan[ib], pc = plan[ic]
    const ha = heights[ia].y, hb = heights[ib].y, hc = heights[ic].y
    va.set(pa.x, ha, pa.y)
    vb.set(pb.x, hb, pb.y)
    vc.set(pc.x, hc, pc.y)
    e1.subVectors(vb, va)
    e2.subVectors(vc, va)
    fn.crossVectors(e1, e2).normalize()
    if (fn.y < 0) {
      const tmp = vb.clone()
      vb.copy(vc)
      vc.copy(tmp)
      fn.negate()
    }

    const avgY = (ha + hb + hc) / 3
    const avgD = (heights[ia].d + heights[ib].d + heights[ic].d) / 3
    const slope = Math.abs(fn.y)

    if (avgY < .14) {
      tint.copy(wetSand).lerp(drySand, Math.max(0, Math.min(1, (avgY + .25) / .4)))
    } else if (slope < .76 && avgY > .35) {
      tint.copy(cliffColors[f % cliffColors.length])
    } else if (avgY < .48 || avgD < 1.15) {
      tint.copy(drySand)
    } else {
      tint.copy(oliveColors[f % oliveColors.length])
    }
    tint.multiplyScalar(.95 + .10 * random())

    for (const v of [va, vb, vc]) {
      positions.push(v.x, v.y, v.z)
      colors.push(tint.r, tint.g, tint.b)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: .91,
  }))
  mesh.name = `Sculpted island (${land.x}, ${land.z})`
  mesh.castShadow = mesh.receiveShadow = true

  // Clustered chamfered boulders along rocky headlands (leaving coves & aprons open).
  const stride = Math.max(3, Math.round(ring.length / 13))
  for (let i = 0; i < ring.length; i += stride) {
    const [rx, rz] = ring[i]
    const angle = Math.atan2(rz - cz, rx - cx)
    const inCove = Math.exp(-((1 - Math.cos(angle - profile.coveAngle)) / .14))
    if (inCove > .45) continue
    const ix = rx * .92 + cx * .08
    const iz = rz * .92 + cz * .08
    if (profile.clearZone?.(ix, iz)) continue
    const gy = sampleAt(ix, iz).y
    const size = .48 + random() * Math.min(land.height, 2.5) * .36
    addRockCluster(rocks, ix, gy, iz, size, random, coastalRockPalette, low)
  }

  // Patchy spiky olive grass along edges, ferns, flowers and low bushes.
  for (let i = 0; cover && i < plan.length; i++) {
    if (i >= skirtStart) continue
    const p = plan[i]
    if (profile.clearZone?.(p.x, p.y)) continue
    const info = heights[i]
    if (info.y < .52) continue
    const density = patchDensity(p.x, p.y)
    const edgeBand = info.d > .95 && info.d < 2.8
    if (edgeBand && random() < (low ? .42 : .74)) {
      cover.grass.clump([p.x, info.y - .02, p.y], .82 + random() * .48, random, low ? 1 : 2)
      if (random() < .24) cover.fern([p.x + .25, info.y - .02, p.y - .15], .72 + random() * .35, random)
    } else if (info.y > 1.0 && density > .38) {
      if (random() < .20 * density) cover.grass.clump([p.x, info.y - .02, p.y], .75 + random() * .35, random, 1)
      if (random() < .20 * density) cover.fern([p.x, info.y - .02, p.y], .78 + random() * .38, random)
      if (random() < .18 * density) cover.flower([p.x + .15, info.y - .01, p.y + .15], .9 + random() * .35, random)
    }
    if (info.d > 1.8 && info.y > .9 && density > .45 && random() < (low ? .05 : .09)) {
      cover.bush([p.x, info.y - .05, p.y], .64 + random() * .36, Math.floor(random() * 5), random)
    }
  }

  const group = new Group()
  group.name = mesh.name + ' group'
  group.add(mesh)
  return { group, mesh, sampleAt, ring }
}

export function islandProfileFor(land: Coast): IslandProfile {
  if (land === originalCoasts[1]) {
    return {
      hillX: 21.2, hillZ: 5.8, hillSpread: 22, peak: 2.9,
      coveAngle: -2.55, stepHeight: 1.05,
    }
  }
  if (land === originalCoasts[3]) {
    return {
      hillX: -27.2, hillZ: -37.8, hillSpread: 38, peak: 4.1,
      coveAngle: .62, stepHeight: 1.25,
    }
  }
  if (land === originalCoasts[4]) {
    return {
      hillX: -14.5, hillZ: -97, hillSpread: 110, peak: 4.1,
      coveAngle: -1.6, stepHeight: 1.25,
      pad(x, z, y) {
        if (x > -15.5 && x < 11.5 && z > -83.5) return Math.min(y, 1.32)
        return y
      },
      clearZone: (x, z) => x > -17 && x < 11.5 && z > -86,
    }
  }
  if (land === originalCoasts[5]) {
    return {
      hillX: 64, hillZ: -58, hillSpread: 180, peak: 5.2,
      coveAngle: 2.1, stepHeight: 1.45,
      pad(x, z, y) {
        // Hold flat observatory terrace around (56, -42) and clear the southern ramp.
        const obsDist = Math.hypot(x - 57, z + 41)
        if (obsDist < 10.5) return 5.75
        if (x > 46 && x < 59 && z > -39 && z < -19) return Math.min(y, 1.25)
        return y
      },
      clearZone: (x, z) => (x > 46 && x < 59 && z > -40 && z < -19) || Math.hypot(x - 57, z + 41) < 11.8,
    }
  }
  // originalCoasts[6]: Open Source Shipyard Island
  return {
    hillX: -74, hillZ: -54, hillSpread: 190, peak: 6.2,
    coveAngle: -.8, stepHeight: 1.55,
    pad(x, z, y) {
      if (z > -25.2 && x > -86 && x < -50) return Math.min(y, 1.18)
      return y
    },
    clearZone: (x, z) => z > -26.5 && x > -86 && x < -50,
  }
}
