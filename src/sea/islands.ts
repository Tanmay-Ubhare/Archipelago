import { Group, LOD, Object3D } from 'three'
import type { Boundaries } from './collisions'
import { Geometry, randomSequence, type Point } from './geometry'
import { radius } from './water'
import { originalCoasts as coasts, sampleIslandCoast } from './world'
import { addHomeShore } from './homeShore'
import { type WindUniform } from './foliage'
import { TreeGroveBuilder, type TreeType } from './treeKit'
import { createSampleIsland } from './sampleIsland'
import { buildLookout, buildSculptedIsland, buildSeaStack, islandProfileFor } from './islandTerrain'
import { GroundCoverBuilder } from './groundCover'
export { coasts } from './world'

export type IslandFoliage = {
  trunks: Object3D[]
  canopies: Group
}

export function addIslands(near: Geometry, far: Geometry, bounds: Boundaries,
    wind: WindUniform = { value: 0 }, low = false): IslandFoliage {
  addHomeShore(near, bounds)
  const cover = new GroundCoverBuilder(low)
  const nearGrove = new TreeGroveBuilder(low)
  const random = randomSequence(3603463767)
  const trunks: Object3D[] = []

  const sculpted = new Map<typeof coasts[number], ReturnType<typeof buildSculptedIsland>>()
  coasts.slice(1).forEach((land, i) => {
    if (land === sampleIslandCoast) return
    const profile = islandProfileFor(land)
    const maxEdge = i === 0 ? 4.4 : i <= 2 ? 5.6 : 7.4
    const built = buildSculptedIsland(land, profile, bounds, i === 0 ? near : far, cover, low, 1001 + i * 997, maxEdge)
    sculpted.set(land, built)
    trunks.push(built.mesh)
  })

  const sampleIsland = createSampleIsland(bounds, wind, low)
  trunks.push(sampleIsland.obstacle)

  // Distinct island focal points: timber Lookout overlooking the near cove & Sea Stack off NW channel.
  const island1 = sculpted.get(coasts[1])!
  buildLookout(near, 16.8, island1.sampleAt(16.8, 4.8).y - .04, 4.8, .45)

  const island3 = sculpted.get(coasts[3])!
  buildSeaStack(far, -17.5, island3.sampleAt(-17.5, -34.0).y - .15, -34.0, random)

  // Low foreground bushes along Home & near-right rocky headlands.
  for (const [idx, [x, z]] of ([[-12.6, 4.75], [-13, -6.8], [-14.3, 2.3], [13.4, 3.75]] as const).entries()) {
    const gy = x > 0 ? island1.sampleAt(x, z).y : 2.22
    cover.bush([x, gy - .04, z], .75 + random() * .35, idx, random)
  }

  // Near & mid-channel trees batched into one TreeGroveBuilder (3 draw calls total).
  const nearIslandTrees: readonly [typeof coasts[number], number, number, number, TreeType, number][] = [
    [coasts[1], 14.6, 5.6, 5.4, 'wide', 0],
    [coasts[1], 20.6, 5.2, 6.2, 'tall', 1],
    [coasts[1], 18.6, 8.0, 4.1, 'young', 2],
    [coasts[3], -22.8, -35.8, 6.0, 'tall', 3],
    [coasts[3], -26.4, -37.2, 5.0, 'wide', 0],
    [coasts[3], -21.6, -39.2, 4.0, 'young', 2],
    // Keep the gantry silhouette clear on Project Island.
    [coasts[4], -21.0, -89.0, 4.8, 'wide', 1],
    [coasts[4], 12.0, -87.0, 6.1, 'tall', 0],
    [coasts[4], 14.5, -88.0, 4.3, 'young', 3],
    [coasts[4], -25.0, -94.0, 5.4, 'tall', 2],
    [coasts[4], 18.0, -93.0, 4.9, 'wide', 1],
  ]
  nearIslandTrees.forEach(([land, x, z, h, type, hue], idx) => {
    const built = sculpted.get(land)
    const y = built ? built.sampleAt(x, z).y : land.height
    if (y > .55) nearGrove.add(x, y - .06, z, h, type, 4201 + idx * 89, hue)
  })
  const builtNearGrove = nearGrove.build('Near & channel island trees', wind, true)
  trunks.push(builtNearGrove.trunks)

  const canopies = new Group()
  canopies.name = 'Island foliage and edge grass'
  canopies.add(sampleIsland.group, builtNearGrove.group, cover.build('Island ground cover', wind, true))

  // Outer harbour islands (Observatory & Shipyard) swap from full groves to coarse silhouettes past 105 m.
  const silColors = [0x7a0c28, 0xd9a525, 0xf47a78, 0xe87b35] as const
  const types: readonly TreeType[] = ['tall', 'wide', 'young']
  for (const land of coasts.slice(5)) {
    const built = sculpted.get(land)!
    const profile = islandProfileFor(land)
    const islandGrove = new TreeGroveBuilder(low)
    const silGeo = new Geometry()
    let placed = 0
    for (let attempt = 0; attempt < 28 && placed < 9; attempt++) {
      const a = random() * Math.PI * 2
      const r = radius(a, land.x) * (.25 + random() * .52)
      const x = land.x + land.rx * r * Math.cos(a)
      const z = land.z + land.rz * r * Math.sin(a)
      if (profile.clearZone?.(x, z)) continue
      const sample = built.sampleAt(x, z)
      if (sample.y < .95 || sample.d < 2.2) continue
      const h = 4.0 + random() * 3.8
      const type = types[placed % types.length]
      const lx = x - land.x, lz = z - land.z
      const ly = sample.y - .06
      islandGrove.add(lx, ly, lz, h, type, 5100 + placed * 97 + Math.round(Math.abs(land.x)), placed)
      TreeGroveBuilder.addSilhouette(silGeo, lx, ly, lz, h, type, random() * Math.PI * 2, silColors[placed % silColors.length])
      placed++
    }
    if (placed > 0) {
      const builtGrove = islandGrove.build(`Outer island grove (${land.x})`, wind, true)
      const lod = new LOD()
      lod.name = `Island tree LOD (${land.x}, ${land.z})`
      lod.position.set(land.x, 0, land.z)
      lod.addLevel(builtGrove.group, 0)
      lod.addLevel(silGeo.build('Distant island tree silhouettes', false, .90), 150)
      canopies.add(lod)
    }
  }

  return {
    trunks,
    canopies,
  }
}
