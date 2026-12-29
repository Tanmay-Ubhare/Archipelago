import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  ShapeUtils, Vector2, Vector3,
} from 'three'
import type { Boundaries } from './collisions'
import { coastalPalette } from './coastalPalette'
import type { WindUniform } from './foliage'
import { Geometry, randomSequence, type Point } from './geometry'
import { addRockCluster, coastalRockPalette } from './rockKit'
import { CoastalFloraField, type CoastalSpecies } from './coastalFlora'
import { sampleIslandCoast } from './world'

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

function sampleElevation(x: number, z: number, ring: readonly (readonly [number, number])[]) {
  const d = distanceToRing(x, z, ring)
  const cx = sampleIslandCoast.x, cz = sampleIslandCoast.z
  const dx = x - cx, dz = z - cz
  const angle = Math.atan2(dz, dx)

  // Gently widen the sand apron inside the southwest and northeast coves.
  const swCove = Math.exp(-((1 - Math.cos(angle - 2.38)) / .16))
  const neCove = Math.exp(-((1 - Math.cos(angle + .75)) / .14))
  const beachWidth = .95 + .85 * swCove + .65 * neCove

  // Smooth sand slope up from the waterline.
  const beachRise = .42 * Math.min(1, d / beachWidth)
  const inland = Math.max(0, d - beachWidth * .72)

  // Off-centre hill peaking near (20.1, -25.8).
  const hx = x - 20.1, hz = z + 25.8
  const hill = 3.85 * Math.exp(-(hx * hx / 22 + hz * hz / 18))
  // Secondary lower spur on the northwest side for asymmetric silhouette.
  const sx = x - 14.2, sz = z + 25.2
  const spur = 1.65 * Math.exp(-(sx * sx / 14 + sz * sz / 11))

  const rawHeight = beachRise + Math.min(1, inland / 1.4) * (hill + spur) * .95
  const ripple = .18 * Math.sin(x * .42 + z * .31) + .10 * Math.cos(x * .77 - z * .59)

  // Uneven 3-terrace shaping; stronger cliffs on the west/north sides, gentler slopes into the coves.
  const cliffMask = Math.max(0, Math.min(1, .72 - .58 * swCove - .32 * neCove + .18 * Math.sin(angle * 2 + .5)))
  const step = 1.12
  const level = Math.floor(rawHeight / step)
  const frac = (rawHeight - level * step) / step
  const stepped = (level + (frac < .55 ? frac * .45 : .25 + (frac - .55) / .45 * .75)) * step
  const elevation = rawHeight + (stepped - rawHeight) * cliffMask + Math.min(1, inland / 2) * ripple
  return { y: elevation, d, swCove, neCove, beachWidth }
}

function buildRockArch(g: Geometry, x: number, y: number, z: number, yaw: number, random: () => number) {
  const stones = [0x9a5b45, 0xa8684b, 0x8a4f3b, 0xb27352]
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const at = (lx: number, ly: number, lz: number): Point => [
    x + lx * cos - lz * sin,
    y + ly,
    z + lx * sin + lz * cos,
  ]
  // Two rugged stone piers and a curved keystone span using varied rock kit shapes.
  for (const side of [-1, 1]) {
    g.rock(at(side * 1.45, .35, .1 * side), [.95, .95, .88], stones[side > 0 ? 0 : 2], [.15, yaw + side * .4, .12 * side], side > 0 ? 2 : 5)
    g.rock(at(side * 1.32, 1.32, -.05 * side), [.76, .88, .72], stones[1], [.2 * side, yaw + .9, -.18 * side], 1)
    g.rock(at(side * 1.05, 2.22, .05), [.64, .72, .62], stones[3], [.1, yaw + 1.5, -.35 * side], side > 0 ? 0 : 3)
  }
  const archBlocks = [
    [-.62, 2.84, 0, .62, .48, .56, -.45, 0],
    [-.16, 3.12, .04, .58, .44, .58, -.12, 3],
    [.32, 3.05, -.03, .60, .46, .55, .28, 4],
    [.74, 2.74, .02, .58, .48, .54, .55, 5],
  ] as const
  archBlocks.forEach(([lx, ly, lz, sx, sy, sz, roll, variant], i) => {
    g.rock(at(lx, ly, lz), [sx, sy, sz], stones[i % stones.length],
      [(random() - .5) * .25, yaw + random() * .5, roll], variant)
  })
  // Small weathered cairn marker perched on the arch shoulder.
  g.rock(at(-1.25, 2.82, .08), [.26, .20, .24], 0xb97c56, [.1, yaw, .1], 4)
}

export function createSampleIsland(bounds: Boundaries, wind: WindUniform, low = false) {
  const random = randomSequence(202602)
  const ring = sampleIslandCoast.outline
  bounds.shore(ring.map(([x, z]) => [x, 0, z]))

  // Triangulate interior and refine edges for uneven terraces and cliffs.
  const plan = ring.map(([x, z]) => new Vector2(x, z))
  const boundaryCount = plan.length
  const pending = ShapeUtils.triangulateShape(plan, []).map(([a, b, c]): Triangle => [a, b, c])
  const faces: Triangle[] = []
  const midpoints = new Map<number, number>()
  const maxEdge2 = (low ? 2.1 : 1.45) ** 2

  while (pending.length) {
    let [a, b, c] = pending.pop()!
    const ab = plan[a].distanceToSquared(plan[b])
    const bc = plan[b].distanceToSquared(plan[c])
    const ca = plan[c].distanceToSquared(plan[a])
    if (Math.max(ab, bc, ca) <= maxEdge2) {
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

  // Add an underwater sloping sand skirt outside the coastline ring.
  const skirtStart = plan.length
  const cx = sampleIslandCoast.x, cz = sampleIslandCoast.z
  for (let i = 0; i < boundaryCount; i++) {
    const p = plan[i]
    const dir = new Vector2(p.x - cx, p.y - cz).normalize()
    plan.push(new Vector2(p.x + dir.x * 1.55, p.y + dir.y * 1.55))
  }
  for (let i = 0; i < boundaryCount; i++) {
    const next = (i + 1) % boundaryCount
    const a = i, b = next, c = skirtStart + next, d = skirtStart + i
    faces.push([a, b, c], [a, c, d])
  }

  const heights = plan.map((p, idx) => {
    if (idx >= skirtStart) return { y: -.85, d: -1.55, swCove: 0, neCove: 0, beachWidth: 1 }
    if (idx < boundaryCount) return { y: .03, d: 0, swCove: 0, neCove: 0, beachWidth: 1 }
    return sampleElevation(p.x, p.y, ring)
  })

  // Emit non-indexed triangles so cliff slopes, sand beaches and olive turf shade cleanly.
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

  const terrainGeo = new BufferGeometry()
  terrainGeo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  terrainGeo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  terrainGeo.computeVertexNormals()
  const terrain = new Mesh(terrainGeo, new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: .91,
  }))
  terrain.name = 'Phase 2 sample island terrain'
  terrain.castShadow = terrain.receiveShadow = true

  // Focal point: Stone Rock Arch on the west headland spur overlooking the cove.
  const props = new Geometry(bounds)
  const archX = 12.6, archZ = -24.2
  const archGround = sampleElevation(archX, archZ, ring).y
  buildRockArch(props, archX, Math.max(.55, archGround - .15), archZ, .42, random)

  // Clustered shore boulders around headlands (keeping the sandy coves open).
  for (let i = 0; i < ring.length; i += 5) {
    const [rx, rz] = ring[i]
    const angle = Math.atan2(rz - cz, rx - cx)
    const inCove = Math.exp(-((1 - Math.cos(angle - 2.38)) / .14)) + Math.exp(-((1 - Math.cos(angle + .75)) / .12))
    if (inCove > .45) continue
    const ix = rx * .92 + cx * .08
    const iz = rz * .92 + cz * .08
    const groundY = sampleElevation(ix, iz, ring).y
    const size = .48 + random() * .62
    addRockCluster(props, ix, groundY, iz, size, random, coastalRockPalette, low)
  }

  // Palms ONLY on Sample Island right now so every specimen can be inspected cleanly
  // against reference img/Palms.png before building and placing the other species.
  const flora = new CoastalFloraField()
  const palmPlacements: readonly [CoastalSpecies, number, number, number, number][] = [
    ['palm', 18.8, -24.4, 1.0, .35],           // Tall S-curved palm (top-left of Palms.png)
    ['palmYoung', 16.0, -21.8, 1.05, 1.1],     // Short chunky young palm (top-center)
    ['palmLeaning', 15.6, -20.2, .98, -2.2],   // Low leaning beach palm over cove (top-right)
    ['palmTwin', 21.8, -23.0, .96, -.8],       // Twin diverging palms (bottom-left)
    ['palmWindswept', 17.5, -26.8, .98, .2],   // Windswept palm (bottom-center)
    ['palmTriple', 21.6, -26.4, .95, 2.5],     // Odd 3-stem cluster (bottom-right)
  ]
  for (const [species, px, pz, scale, yaw] of palmPlacements) {
    const py = sampleElevation(px, pz, ring).y
    flora.add(species, px, py - .08, pz, scale, yaw)
  }

  const group = new Group()
  group.name = 'Phase 2 sample island'
  group.add(
    terrain,
    props.build('Sample island rock arch and boulders', true, .90),
    flora.build('Sample island palms', wind, !low),
  )

  return { group, obstacle: terrain }
}
