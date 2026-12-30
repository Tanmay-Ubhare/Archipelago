import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
} from 'three'
import type { Boundaries } from './collisions'
import { Geometry, randomSequence, type Point } from './geometry'
import { pocket, sampleIslandCoast } from './world'

function coastRadiusAt(angle: number) {
  return .91
    + .080 * Math.cos(2 * angle - .45)
    + .050 * Math.sin(3 * angle + .75)
    - .145 * pocket(angle, 2.35, .52)
    - .115 * pocket(angle, -.78, .48)
}

function sandPoint(angle: number, t: number): [number, number] {
  const r = coastRadiusAt(angle) * t
  return [
    sampleIslandCoast.x + sampleIslandCoast.rx * r * Math.cos(angle),
    sampleIslandCoast.z + sampleIslandCoast.rz * r * Math.sin(angle),
  ]
}

function sandElevation(angle: number, t: number) {
  if (t >= 1) {
    const off = (t - 1) / .14
    return -.04 - .62 * Math.pow(off, .82)
  }
  const inland = 1 - t
  const coveBroadening = .045 * Math.sin(2 * angle - .85)
  return -.04 + (.60 + coveBroadening) * Math.sin(Math.PI * .5 * Math.pow(inland, .56))
}

// Evaluate beach height at an arbitrary (x, z) point so broken planks & props hug the slope.
export function sampleHeroSand(x: number, z: number) {
  const dx = (x - sampleIslandCoast.x) / sampleIslandCoast.rx
  const dz = (z - sampleIslandCoast.z) / sampleIslandCoast.rz
  const angle = Math.atan2(dz, dx)
  const rMax = coastRadiusAt(angle)
  const t = Math.hypot(dx, dz) / rMax
  return { y: sandElevation(angle, t), t, angle }
}

function grassBoundaryRadius(angle: number) {
  // Asymmetric irregular plateau hugging the north/east shoulder, leaving wide sunlit south/west beach.
  return coastRadiusAt(angle) * (
    .60
    + .085 * Math.cos(3 * angle - .65)
    + .055 * Math.sin(2 * angle + .85)
    - .110 * pocket(angle, 1.90, .54)
    + .085 * pocket(angle, -.35, .50)
  )
}

export function heroGrassPoint(angle: number, u: number): [number, number] {
  const cx = sampleIslandCoast.x + .85
  const cz = sampleIslandCoast.z - .95
  const r = grassBoundaryRadius(angle) * u
  return [
    cx + sampleIslandCoast.rx * .84 * r * Math.cos(angle),
    cz + sampleIslandCoast.rz * .84 * r * Math.sin(angle),
  ]
}

export function heroGrassElevation(x: number, z: number, u: number) {
  // Off-center smooth hill cresting northeast of center + gentle organic deck relief.
  const dx = x - 24.4, dz = z + 27.2
  const hill = 2.25 * Math.exp(-(dx * dx / 25.0 + dz * dz / 20.0))
  const deck = .94 + .07 * Math.sin(x * .22 + z * .19) + hill
  if (u <= .74) return deck
  // Soft wide bevelled shoulder gently descending into the sand beach.
  const bevelT = Math.min(1, (u - .74) / .26)
  const shoulder = .5 * (1 + Math.cos(Math.PI * bevelT))
  const skirtDip = u > 1 ? (u - 1) * 3.2 : 0
  return .36 + (deck - .36) * shoulder - skirtDip
}

function buildRadialMesh(
  segments: number,
  tValues: readonly number[],
  sampleVertex: (angle: number, t: number, color: Color) => [number, number, number],
) {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const tint = new Color()
  const rings = tValues.length

  const [cx, cy, cz] = sampleVertex(0, 0, tint)
  positions.push(cx, cy, cz)
  colors.push(tint.r, tint.g, tint.b)

  for (let r = 0; r < rings; r++) {
    const t = tValues[r]
    for (let s = 0; s < segments; s++) {
      const a = s * Math.PI * 2 / segments
      const [vx, vy, vz] = sampleVertex(a, t, tint)
      positions.push(vx, vy, vz)
      colors.push(tint.r, tint.g, tint.b)
    }
  }

  for (let s = 0; s < segments; s++) {
    const next = (s + 1) % segments
    indices.push(0, 1 + next, 1 + s)
  }

  for (let r = 1; r < rings; r++) {
    const inner = 1 + (r - 1) * segments
    const outer = 1 + r * segments
    for (let s = 0; s < segments; s++) {
      const next = (s + 1) % segments
      const a = inner + s, b = inner + next
      const c = outer + s, d = outer + next
      indices.push(a, b, d, a, d, c)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function mergeSmoothParts(parts: BufferGeometry[]) {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  let offset = 0

  for (const part of parts) {
    const pos = part.getAttribute('position')
    const norm = part.getAttribute('normal')
    const col = part.getAttribute('color')
    const idx = part.getIndex()!
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i))
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i))
      colors.push(col.getX(i), col.getY(i), col.getZ(i))
    }
    for (let i = 0; i < idx.count; i++) {
      indices.push(idx.getX(i) + offset)
    }
    offset += pos.count
    part.dispose()
  }

  const merged = new BufferGeometry()
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3))
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  merged.setAttribute('color', new Float32BufferAttribute(colors, 3))
  merged.setIndex(indices)
  return merged
}

const cleanRock = [0xc9dce0, 0xbcd1d7, 0xd8e8eb, 0xb0c6cd] as const
const mossRock = [0x4fae5a, 0x5cc266, 0x459f50] as const
const woodPlanks = [0xa86b45, 0x9b603c, 0xb5774f, 0x8f5735] as const

function addRockCluster(
  g: Geometry,
  x: number,
  y: number,
  z: number,
  yaw: number,
  largeScale: number,
  smallOffsets: readonly (readonly [dx: number, dz: number, s: number, rot: number, v: number])[],
  mossy: boolean,
) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const pt = (lx: number, ly: number, lz: number): Point => [
    x + lx * c - lz * s, y + ly, z + lx * s + lz * c,
  ]
  const rockYaw = (a: number) => -yaw + a
  // 1 large blocky chamfered pale blue-grey #C9DCE0 slab core (with mossy crest on grass).
  g.beveledBox(pt(0, largeScale * .30, 0), [largeScale * 1.48, largeScale * .92, largeScale * 1.24],
    cleanRock[0], [.08, rockYaw(.22), .05])
  g.beveledBox(pt(.22, largeScale * .62, -.12), [largeScale * .94, largeScale * .58, largeScale * .84],
    cleanRock[2], [-.06, rockYaw(.75), .07])
  if (mossy) {
    // Low mossy turf slabs hugging the top shoulder of the large stone block.
    g.beveledBox(pt(.14, largeScale * .88, -.08), [largeScale * .84, largeScale * .16, largeScale * .74],
      mossRock[0], [-.04, rockYaw(.72), .05])
    g.beveledBox(pt(-.22, largeScale * .72, .16), [largeScale * .64, largeScale * .14, largeScale * .54],
      mossRock[1], [.06, rockYaw(.25), .04])
  }
  smallOffsets.forEach(([dx, dz, scale, rot, variant], i) => {
    const useSlab = i % 2 === 0
    if (useSlab) {
      g.beveledBox(pt(dx, scale * .20, dz), [scale * 1.28, scale * .72, scale * 1.06],
        cleanRock[(i + 1) % cleanRock.length], [.10 * (i % 2 ? 1 : -1), rockYaw(rot), .07])
    } else {
      g.rock(pt(dx, scale * .18, dz), [scale * 1.04, scale * .68, scale * .92],
        cleanRock[(i + 1) % cleanRock.length], [.12, rockYaw(rot), .06], variant)
    }
    if (mossy && i < 2) {
      g.beveledBox(pt(dx, scale * .54, dz), [scale * .88, scale * .13, scale * .74],
        mossRock[(i + 1) % mossRock.length], [.05, rockYaw(rot), .05])
    }
  })
}

function addSmallDockAndLamp(g: Geometry, bounds: Boundaries, landX: number, landZ: number, yaw: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const pt = (lx: number, ly: number, lz: number): Point => [
    landX + lx * c - lz * s, ly, landZ + lx * s + lz * c,
  ]
  const dockLen = 3.8
  const deckY = .44
  const width = 1.95
  // Keep boat physics clear of the protruding small dock without resizing the coastline mask.
  const mid = pt(0, 0, dockLen * .52)
  bounds.circle(mid[0], mid[2], 1.25)

  // Three.js Euler Y rotation rotates +Z -> +X (opposite sign to pt's +Z -> -X), so pass -yaw.
  const boxYaw = -yaw
  for (const sx of [-.66, .66]) {
    g.box(pt(sx, deckY - .09, dockLen * .5), [.14, .12, dockLen + .1], woodPlanks[3], [0, boxYaw, 0])
  }
  for (const sx of [-.84, .84]) {
    for (const sz of [.45, 2.05, 3.60]) {
      g.post(pt(sx, -.78, sz), pt(sx, deckY + .28, sz), .115, woodPlanks[3])
      g.post(pt(sx, deckY + .28, sz), pt(sx, deckY + .35, sz), .125, woodPlanks[2])
    }
  }
  // Right-side low timber handrail along the outer dock.
  g.box(pt(.84, deckY + .22, dockLen * .52), [.08, .08, dockLen - .4], woodPlanks[1], [0, boxYaw, 0])

  const plankCount = 10
  for (let i = 0; i < plankCount; i++) {
    const pz = .18 + i * (dockLen - .24) / (plankCount - 1)
    const jitter = (i % 3 - 1) * .025
    const slant = ((i * 7) % 5 - 2) * .022
    g.beveledBox(
      pt(jitter, deckY, pz),
      [width + (i % 2) * .08, .085, .31],
      woodPlanks[i % woodPlanks.length],
      [0, boxYaw + slant, 0],
    )
  }

  // Warm #A86B45 wooden lamp post with angled arm & glowing yellow lantern at the dock head.
  const lx = 1.08, lz = .18
  const [wx, , wz] = pt(lx, 0, lz)
  const postBase = sampleHeroSand(wx, wz).y - .06
  g.post(pt(lx, postBase, lz), pt(lx, postBase + 2.45, lz), .085, woodPlanks[3])
  g.box(pt(lx - .34, postBase + 2.38, lz), [.82, .09, .09], woodPlanks[1], [0, boxYaw, 0])
  g.box(pt(lx - .18, postBase + 2.16, lz), [.46, .07, .07], woodPlanks[3], [0, boxYaw, -.68])
  g.post(pt(lx - .64, postBase + 2.22, lz), pt(lx - .64, postBase + 2.36, lz), .024, 0x3b444b)
  g.box(pt(lx - .64, postBase + 2.18, lz), [.28, .065, .28], 0x3b444b, [0, boxYaw, 0])
  g.box(pt(lx - .64, postBase + 1.98, lz), [.20, .30, .20], 0xffe55a, [0, boxYaw, 0])
  g.box(pt(lx - .64, postBase + 1.81, lz), [.24, .055, .24], 0x3b444b, [0, boxYaw, 0])
}

function addBrokenPlankPath(g: Geometry, random: () => number) {
  // Broken plank trail clusters (wide crosswise boards with sandy gaps) from the dock across the sand.
  const segments: readonly (readonly [x: number, z: number, heading: number, planks: number])[] = [
    [15.8, -19.8, -.42, 4],
    [17.5, -20.5, -.38, 3],
    [19.2, -21.2, -.32, 4],
    [20.8, -21.9, -.44, 3],
  ]
  segments.forEach(([cx, cz, heading, count], groupIdx) => {
    const fwdX = Math.cos(heading), fwdZ = Math.sin(heading)
    const plankYaw = -heading + Math.PI * .5
    for (let i = 0; i < count; i++) {
      const along = (i - (count - 1) * .5) * .36
      const side = (random() - .5) * .18
      const px = cx + fwdX * along - fwdZ * side
      const pz = cz + fwdZ * along + fwdX * side
      const ground = sampleHeroSand(px, pz).y
      const tilt = (random() - .5) * .16
      const ahead = sampleHeroSand(px + fwdX * .22, pz + fwdZ * .22).y - ground
      const roll = Math.atan2(ahead, .22) * .65
      // Wide board (X = width across trail, Z = narrow board depth along trail).
      g.beveledBox(
        [px, ground + .042, pz],
        [1.52 + (random() - .5) * .28, .068, .28],
        woodPlanks[(groupIdx + i) % woodPlanks.length],
        [(random() - .5) * .05, plankYaw + tilt, -roll],
      )
    }
  })
}

export function createSampleIsland(bounds: Boundaries, low = false) {
  const random = randomSequence(202603)
  const ring = sampleIslandCoast.outline
  bounds.shore(ring.map(([x, z]) => [x, 0, z]))

  const segments = low ? 80 : 128
  const drySand = new Color(0xf8edb8)
  const wetSand = new Color(0xe8d49a)
  const aquaApron = new Color(0x52e5d4)
  const sandRings = low
    ? [.16, .34, .52, .68, .82, .91, .97, 1.0, 1.04, 1.09, 1.14]
    : [.10, .20, .30, .40, .50, .60, .70, .80, .88, .94, .97, 1.0, 1.03, 1.07, 1.11, 1.14]

  const sandGeo = buildRadialMesh(segments, sandRings, (angle, t, out) => {
    const [x, z] = sandPoint(angle, t)
    const y = sandElevation(angle, t)
    if (t > 1) {
      out.copy(wetSand).lerp(aquaApron, Math.min(1, (t - 1) / .10))
    } else if (t > .90) {
      out.copy(drySand).lerp(wetSand, (t - .90) / .10)
    } else {
      out.copy(drySand)
    }
    return [x, y, z]
  })

  const grassBase = new Color(0x4fae5a)
  const grassLight = new Color(0x63cc6e)
  const grassDark = new Color(0x3f984b)
  const grassBevel = new Color(0x47a454)
  const grassRings = low
    ? [.16, .34, .52, .68, .78, .86, .93, .98, 1.02, 1.07]
    : [.10, .20, .30, .40, .50, .60, .70, .76, .82, .88, .93, .97, 1.00, 1.04, 1.08]

  const grassGeo = buildRadialMesh(segments, grassRings, (angle, u, out) => {
    const [x, z] = heroGrassPoint(angle, u)
    const y = heroGrassElevation(x, z, u)
    const patch = .5 + .5 * Math.sin(x * .34 + Math.cos(z * .29) * 1.4) * Math.cos(z * .31 - .7)
    const crest = Math.max(0, Math.min(1, (y - 1.15) / 1.8))
    const lip = Math.max(0, Math.min(1, (u - .74) / .26))
    out.copy(grassBase)
      .lerp(grassDark, Math.max(0, (.46 - patch) * 1.5))
      .lerp(grassLight, Math.max(crest * .65, (patch - .52) * 1.3))
      .lerp(grassBevel, lip * .45)
    return [x, y, z]
  })

  const terrain = new Mesh(
    mergeSmoothParts([sandGeo, grassGeo]),
    new MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: .88, metalness: 0 }),
  )
  terrain.name = 'Phase 2 sample island terrain'
  terrain.castShadow = terrain.receiveShadow = true

  const props = new Geometry(bounds)

  // 3 rock clusters: 2 clean pale blue-grey at the shore, 1 mossy on the grass plateau rim.
  const [c1x, c1z] = sandPoint(3.25, .88)
  addRockCluster(props, c1x, sampleHeroSand(c1x, c1z).y, c1z, .45, 1.18, [
    [-1.15, .55, .64, .8, 1], [.95, -.75, .54, 1.7, 2], [-.35, -1.05, .48, 2.5, 4],
  ], false)

  const [c2x, c2z] = sandPoint(.55, .86)
  addRockCluster(props, c2x, sampleHeroSand(c2x, c2z).y, c2z, -1.1, 1.08, [
    [-.98, .62, .58, .5, 3], [.88, .48, .50, 1.9, 5], [.25, -.95, .45, 2.8, 1],
  ], false)

  const [c3x, c3z] = heroGrassPoint(2.05, .84)
  addRockCluster(props, c3x, heroGrassElevation(c3x, c3z, .84) - .06, c3z, .82, 1.12, [
    [1.05, .42, .62, .9, 2], [-.82, .75, .52, 2.1, 4],
  ], true)

  // Small wooden dock extending into the calm SW cove + glowing lantern lamp post + broken plank path.
  const [dockX, dockZ] = sandPoint(2.35, .94)
  addSmallDockAndLamp(props, bounds, dockX, dockZ, Math.PI * .25)
  addBrokenPlankPath(props, random)

  const group = new Group()
  group.name = 'Phase 2 sample island'
  const outcrops = props.build('Sample island dock, planks, lamp and rocks', true, .88)
  group.add(terrain, outcrops)

  return { group, obstacle: terrain, outcrops }
}
