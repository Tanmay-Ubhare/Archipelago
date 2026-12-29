import { Group } from 'three'
import type { Boundaries } from './collisions'
import { Geometry, randomSequence, type Point } from './geometry'
import { radius, type Coast } from './water'
import { originalCoasts as coasts } from './world'
import { addHomeShore } from './homeShore'
import { LeafClusterBuilder, type WindUniform } from './foliage'
import { GrassTuftBuilder } from './grass'
export { coasts } from './world'

const stone = [0x76483c, 0x914f3d, 0x805549, 0x5c4b47, 0xa5694a]

function island(shape: Geometry, land: Coast, random: () => number, bounds: Boundaries,
    bushes: LeafClusterBuilder, grass: GrassTuftBuilder) {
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
  const bands = [0xc99460, 0xdfa76c, 0xf2c382, 0x914f3d, 0x76853c, 0x6b7b35]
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
    shape.face(0x6e7e37, rings[6][i], rings[6][j], [x, height, z])
    if (i % 2 === 0) {
      const [gx, gy, gz] = rings[5][i]
      if (!(port && gx > -17 && gz > -91 && gx < 10) && !(land === coasts[5] && gx > 47 && gx < 59 && gz > -40)) {
        grass.add([gx, gy - .03, gz], .82 + random() * .5, random() * Math.PI * 2, random)
      }
    }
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
      if (land===coasts[5] && sx>49 && sx<57 && sz> -39)continue
      if (port && sx > -17 && sz > -91 && sx < 10) continue
      if (j === 0 || random() < .55) {
        bushes.bush([sx, height - .06, sz], Math.max(.55, (r + h) * .45), i + j, random)
      }
    }
  }
}

export function makePalm(shape: Geometry, x: number, y: number, z: number, height: number, lean: number,
    leaves?: LeafClusterBuilder, paletteIndex?: number) {
  const random = randomSequence(Math.round((x + z) * 100))
  const phase = Math.atan2(.65, lean || .01)
  if (leaves) {
    leaves.tree(shape, [x, y, z], height, phase, paletteIndex ?? Math.abs(Math.round(x + z)), random)
    return
  }
  const fallback = new LeafClusterBuilder()
  fallback.tree(shape, [x, y, z], height, phase, paletteIndex ?? Math.abs(Math.round(x + z)), random)
}

export type IslandFoliage = {
  trunks: Group[]
  canopies: Group
}

export function addIslands(near: Geometry, far: Geometry, bounds: Boundaries, wind: WindUniform = { value: 0 }): IslandFoliage {
  addHomeShore(near, bounds)
  const leaves = new LeafClusterBuilder()
  const grass = new GrassTuftBuilder()
  // Resume the original seed immediately after the old Home mesh so the
  // other islands, outcrops and backdrop retain their exact placements.
  const random = randomSequence(3603463767)
  coasts.slice(1).forEach((land, i) => island(i === 0 ? near : far, land, random, bounds, leaves, grass))
  // Small outcrops break the continuous laterite banks on the outer shores.
  for (const land of coasts.slice(5)) {
    const direction = land.x < 0 ? 1 : -1
    for (let i = 0; i < 32; i++) {
      const a = i * 0.083
      const r = radius(direction === 1 ? a : Math.PI - a, land.x)
      const x = land.x + direction * land.rx * r * Math.cos(a) * 0.84
      const z = land.z + land.rz * r * Math.sin(a) * 0.84
      const size = 0.95 + random() * 2.75
      if(land===coasts[5] && x>48 && x<58 && z> -38)continue
      far.rock([x, 0.7, z], [size, size * 1.2, size], stone[i % 5], [0.2, a, 0.18])
    }
  }
  for (const [idx, [x, z]] of ([[-12.6, 4.75], [-13, -6.8], [-14.3, 2.3], [13.4, 3.75]] as const).entries()) {
    const ground = x < 0 ? 2.22 : 1.74
    leaves.bush([x, ground - .04, z], .75 + random() * .35, idx, random)
  }
  const trunks: Group[] = []
  let treeSeed = 0
  function tree(zone: Geometry, x: number, y: number, z: number, height: number, lean: number) {
    const treeGeo = new Geometry()
    const treeRandom = randomSequence(Math.round((x + z) * 100) + treeSeed)
    const phase = Math.atan2(.65, lean || .01)
    leaves.tree(treeGeo, [x, y, z], height, phase, treeSeed++, treeRandom)
    const model = treeGeo.build('Island tree trunk', true, zone === near ? .78 : .84)
    trunks.push(model)
  }
  tree(near, 13.6, 1.75, 3.6, 5.8, -2.4)
  tree(near, 15.5, 1.75, 2.2, 4.6, -1.1)
  tree(near, 13, 1.75, 6.5, 3.9, -1.8)
  tree(far, 13.3, 1.4, -22.5, 5.8, -2.4)
  tree(far, 15, 1.4, -23, 4.0, 0.5)
  tree(far, 17, 1.4, -26, 4.8, 1.4)
  tree(far, -17, 3.2, -33, 5.9, 1.9)
  tree(far, -20, 3.2, -35, 4.7, -0.4)
  // Keep the gantry silhouette clear of tall trees on the project island.
  tree(far, -21, 2.1, -89, 4.8, -1.7)
  tree(far, 12, 2.1, -87, 6.1, 1.6)
  tree(far, 14.5, 2.1, -88, 4.3, 0.65)
  for (const land of coasts.slice(5)) {
    for (let i = 0; i < 10; i++) {
      const x = land.x + (random() - 0.5) * land.rx * 1.3
      const z=land.z+random()*5, h=4+random()*4.2, lean=random()*3-1.5
      if(land===coasts[5] && x>48 && x<66 && z> -48)continue
      tree(far,x,land.height,z,h,lean)
    }
  }

  const canopies = new Group()
  canopies.name = 'Island foliage and edge grass'
  canopies.add(leaves.build('Island leaf-card canopies', wind, true), grass.build('Island spiky olive grass', wind, true))
  return {
    trunks,
    canopies,
  }
}
