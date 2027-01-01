import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  MathUtils, Vector2,
} from 'three'
import type { Boundaries } from '../navigation/collisions'
import type { Coast } from '../water/oceanFields'
import { Geometry, randomSequence, type Point } from './geometry'
import { GroundCoverBuilder, patchDensity } from '../vegetation/groundCover'
import { addRockCluster, coastalRockPalette, limestoneStart } from './rockKit'
import { islandTrail } from './islandTrails'
import { radius, originalCoasts } from '../world/world'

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
  trail?: [number, number][]
  spur?: [number, number, number]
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
  const palette = coastalRockPalette
  g.rock([x, y + .65, z], [1.45, 1.55, 1.35], palette[0], [.12, .5, .08], limestoneStart + 1)
  g.rock([x + .12, y + 2.05, z - .08], [1.02, 1.45, .95], palette[1], [-.08, 1.7, .14], limestoneStart + 5)
  g.rock([x - .08, y + 3.28, z + .06], [.66, 1.05, .62], palette[3], [.16, 2.8, -.1], limestoneStart + 1)
  g.rock([x - 1.25, y + .45, z + .65], [.92, 1.12, .88], palette[2], [.18, .9, -.22], limestoneStart + 2)
  g.rock([x - 1.15, y + 1.42, z + .55], [.58, .85, .56], palette[0], [.1, 2.1, -.15], limestoneStart)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + random() * .5
    g.rock([x + Math.cos(a) * 1.4, y - .05, z + Math.sin(a) * 1.4], [.55, .45, .52], palette[i % 4], [.2, a, .1], limestoneStart + i)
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

  const cx = land.x, cz = land.z
  const trail = profile.trail && islandTrail(land, profile.trail)
  const margin = (angle: number) => {
    const cove = Math.exp((Math.cos(angle - profile.coveAngle) - 1) / .28)
    const scallop = .32 * Math.sin(7 * angle + seed) + .18 * Math.cos(11 * angle - seed)
    if (trail) {
      const bay = Math.exp((Math.cos(angle - profile.coveAngle) - 1) / .055)
      return 1.65 + 1.2 * cove + Math.min(4.6, land.rz * .17) * bay + .5 * Math.sin(angle * 4 + seed) + scallop
    }
    return 1.85 + 1.65 * cove + .44 * Math.sin(angle * 3 + seed) + .28 * Math.cos(angle * 5) + scallop * .6
  }
  const sampleAt = (x: number, z: number) => {
    const d = distanceToRing(x, z, ring)
    const angle = Math.atan2(z - cz, x - cx)
    const cove = Math.exp(-((1 - Math.cos(angle - profile.coveAngle)) / .20))
    const beachWidth = margin(angle)
    const beach = MathUtils.smoothstep((d / beachWidth) ** .72, 0, .88)
    const inland = Math.max(0, d - beachWidth)
    const hx = x - profile.hillX, hz = z - profile.hillZ
    const hill = profile.peak * Math.exp(-(hx * hx + hz * hz) / profile.hillSpread)
    const rise = MathUtils.smoothstep(inland, 0, 2.8 + profile.stepHeight)
    const ripple = .14 * Math.sin(x * .34 + z * .27) + .10 * Math.cos(x * .62 - z * .48)
    let y = .015 + .62 * beach + .21 * MathUtils.smoothstep(d, beachWidth - .14, beachWidth)
      + rise * (land.height * .42 + hill * .8 + ripple)
    if (profile.spur) {
      const [sx,sz,height] = profile.spur
      const ridge = Math.exp(-((x-sx)**2 / 45 + (z-sz)**2 / 28))
      y += rise * (ridge * height + hill * .37)
    }
    if (profile.pad) y = profile.pad(x, z, y)
    return { y, d, cove }
  }

  // Follow each bay with separate sand and sod loops. Repeating the join
  // gives the raised turf a crisp cut edge while keeping the sand smooth.
  const plan: Vector2[] = []
  const uvs: number[] = []
  const heights: ReturnType<typeof sampleAt>[] = []
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const rays = ring.map(([x,z]) => {
    const radius = Math.hypot(x - cx, z - cz)
    const angle = Math.atan2(z - cz, x - cx)
    const point = (r: number) => new Vector2(cx + r * Math.cos(angle), cz + r * Math.sin(angle))
    let lo = 0, hi = radius
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2
      const p = point(mid)
      if (distanceToRing(p.x, p.y, ring) > margin(angle)) lo = mid
      else hi = mid
    }
    return { point, radius, lip: lo }
  })
  const n = rays.length
  function loop(at: (lip: number, radius: number) => number, hex: number, connect = true, submerged = false, turf = false) {
    const tint = new Color(hex)
    const start = plan.length
    rays.forEach(({ point, radius, lip }, i) => {
      const p = point(at(lip, radius))
      const h = submerged ? { y: -.88, d: -1.65, cove: 0 } : sampleAt(p.x, p.y)
      if (trail) uvs.push(...(turf ? trail.uv(p.x,p.y) : [0,0]))
      positions.push(p.x, h.y, p.y)
      colors.push(tint.r, tint.g, tint.b)
      plan.push(p)
      heights.push(h)
      if (connect) {
        const a = start + i, b = start + (i + 1) % n
        indices.push(a - n, b - n, a, b - n, b, a)
      }
    })
  }
  const rows = Math.ceil(4 * Math.max(land.rx, land.rz) / (trail ? 3.2 : maxEdge))
  for (let j = 0; j <= rows; j++) {
    const tint = trail ? (j === rows ? 0xd5eed8 : 0xffffff) : (j === rows ? 0x399b50 : 0x46a756)
    loop(lip => lip * j / rows, tint, j > 0, false, true)
  }
  loop(lip => lip, 0x32834e, false)
  loop(lip => lip + .17, 0x267349)
  loop(lip => lip + .17, 0xfff4c6, false)
  for (const t of [.24,.48,.66,.78,.86,.92,.97,1]) {
    loop((lip,r) => MathUtils.lerp(lip + .17, r, t), t < .85 ? 0xfff4c6 : t < .95 ? 0xffe9bb : 0xf6d2a7)
  }
  const skirtStart = plan.length
  loop((_,r) => r + 1.65, 0x6fe3d4, true, true)
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  if (trail) geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, new MeshStandardMaterial({
    vertexColors: true, roughness: .96, map: trail?.map ?? null,
  }))
  if (trail) mesh.material.addEventListener('dispose', () => trail.map.dispose())
  mesh.name = `Sculpted island (${land.x}, ${land.z})`
  mesh.castShadow = mesh.receiveShadow = true

  // Clustered chamfered boulders along rocky headlands (leaving coves & aprons open).
  const stride = Math.max(3, Math.round(ring.length / 14))
  for (let i = 0; i < ring.length; i += stride) {
    const [rx, rz] = ring[i]
    const angle = Math.atan2(rz - cz, rx - cx)
    const inCove = Math.exp(-((1 - Math.cos(angle - profile.coveAngle)) / .14))
    if ((trail && trail.distance(rx,rz) < 2.5) || inCove > .45 || Math.sin(angle * 3 + seed) > .65) continue
    const ix = rx * .92 + cx * .08
    const iz = rz * .92 + cz * .08
    if (profile.clearZone?.(ix, iz)) continue
    const gy = sampleAt(ix, iz).y
    const size = .55 + random() ** 1.7 * Math.min(land.height, 2.5) * .53
    addRockCluster(rocks, ix, gy, iz, size, random, coastalRockPalette, low)
  }

  // Patchy spiky grass along edges, ferns, flowers and low bushes.
  for (let i = 0; cover && i < plan.length; i += 7) {
    if (i >= skirtStart) continue
    const p = plan[i]
    if (profile.clearZone?.(p.x, p.y)) continue
    const info = heights[i]
    if (info.y < .52 || (trail && (info.d < margin(Math.atan2(p.y-cz,p.x-cx)) || trail.distance(p.x,p.y) < 1.3))) continue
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
  return { group, mesh, sampleAt, ring, trail }
}

export function islandProfileFor(land: Coast): IslandProfile {
  const profile=localProfile(land)
  const dx=land===originalCoasts[5]?land.x-56:0
  const dz=land===originalCoasts[5]?land.z+52:land===originalCoasts[6]?land.z+47:0
  if(!dx&&!dz)return profile
  const {spur,pad,clearZone}=profile
  return {...profile,hillX:profile.hillX+dx,hillZ:profile.hillZ+dz,
    trail:profile.trail?.map(([x,z])=>[x+dx,z+dz]),
    spur:spur && [spur[0]+dx,spur[1]+dz,spur[2]],
    pad:pad && ((x,z,y)=>pad(x-dx,z-dz,y)),
    clearZone:clearZone && ((x,z)=>clearZone(x-dx,z-dz))}
}

function localProfile(land: Coast): IslandProfile {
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
      trail: [[-19,-32.7],[-22,-34.4],[-24,-34],[-26,-34.7],[-29,-34.5],[-35,-36]],
    }
  }
  if (land === originalCoasts[4]) {
    return {
      hillX: -14.5, hillZ: -97, hillSpread: 110, peak: 4.1,
      coveAngle: -.52, stepHeight: 1.25, spur: [8,-87,2.8],
      trail: [[5,-82],[6,-86],[3,-91],[5,-94],[10,-95],[12,-98],[18,-99]],
      pad(x, z, y) {
        if (x > -15.5 && x < 11.5) {
          const apron = MathUtils.smoothstep(z, -90, -83.5)
          return MathUtils.lerp(y, Math.min(y, 1.32), apron)
        }
        return y
      },
      clearZone: (x, z) => x > -17 && x < 11.5 && z > -86,
    }
  }
  if (land === originalCoasts[5]) {
    return {
      hillX: 64, hillZ: -58, hillSpread: 180, peak: 5.2,
      coveAngle: -2.84, stepHeight: 1.45, spur: [44,-49,4.6],
      trail: [[52,-42],[49,-45],[48,-51],[51,-56],[47,-60],[41,-58],[35,-59]],
      pad(x, z, y) {
        // Hold flat observatory terrace around (56, -42) and clear the southern ramp.
        const obsDist = Math.hypot(x - 57, z + 41)
        if (obsDist < 10.5) return 5.75
        if (z < -39) return MathUtils.lerp(5.75, y, MathUtils.smoothstep(obsDist, 10.5, 15))
        if (x > 46 && x < 59 && z > -39 && z < -19) return Math.min(y, 1.25)
        return y
      },
      clearZone: (x, z) => (x > 46 && x < 59 && z > -40 && z < -19) || Math.hypot(x - 57, z + 41) < 11.8,
    }
  }
  // originalCoasts[6]: Open Source Shipyard Island
  return {
    hillX: -74, hillZ: -54, hillSpread: 190, peak: 6.2,
    coveAngle: -.59, stepHeight: 1.55, spur: [-56,-41,4.2],
    trail: [[-66,-29],[-66,-33],[-66,-37],[-69,-43],[-65,-49],[-58,-51],[-55,-57],[-47,-62]],
    pad(x, z, y) {
      if (x > -86 && x < -50) {
        const apron = MathUtils.smoothstep(z, -42, -36.5)
        return MathUtils.lerp(y, Math.min(y, 1.18), apron)
      }
      return y
    },
    clearZone: (x, z) => z > -37.5 && x > -86 && x < -50,
  }
}
