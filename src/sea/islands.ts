import { Group, LOD, Object3D } from 'three'
import type { Boundaries } from './collisions'
import { Geometry, randomSequence, type Point } from './geometry'
import { radius } from './water'
import { nearRightCoast, nwChannelCoast, originalCoasts as coasts, sampleIslandCoast } from './world'
import { addHomeShore } from './homeShore'
import { type WindUniform } from './foliage'
import { TreeGroveBuilder, type TreeType } from './treeKit'
import { createSampleIsland } from './sampleIsland'
import { buildLookout, buildSculptedIsland, buildSeaStack, islandProfileFor } from './islandTerrain'
import { GroundCoverBuilder } from './groundCover'
import { channelPlanting, lookoutPlanting, plantCoast, projectPlanting, samplePlanting,
  type VegetationPlacement } from './vegetationLayout'
export { coasts } from './world'

export type IslandFoliage = {
  trunks: Object3D[]
  canopies: Group
  vegetation: VegetationPlacement[][]
}

export function addIslands(near: Geometry, far: Geometry, bounds: Boundaries,
    wind: WindUniform = { value: 0 }, low = false): IslandFoliage {
  addHomeShore(near, bounds)
  const cover = new GroundCoverBuilder(low)
  const random = randomSequence(3603463767)
  const trunks: Object3D[] = []

  const sculpted = new Map<typeof coasts[number], ReturnType<typeof buildSculptedIsland>>()
  coasts.slice(1).forEach((land, i) => {
    if (land === sampleIslandCoast) return
    const profile = islandProfileFor(land)
    const maxEdge = i === 0 ? 4.4 : i <= 2 ? 5.6 : 7.4
    const built = buildSculptedIsland(land, profile, bounds, i === 0 ? near : far,
      i <= 2 ? undefined : cover, low, 1001 + i * 997, maxEdge)
    sculpted.set(land, built)
    trunks.push(built.mesh)
  })

  const sampleIsland = createSampleIsland(bounds, low)
  trunks.push(sampleIsland.obstacle)

  // Distinct island focal points: timber Lookout overlooking the near cove & Sea Stack off NW channel.
  const island1 = sculpted.get(coasts[1])!
  buildLookout(near, 16.8, island1.sampleAt(16.8, 4.8).y - .04, 4.8, .45)

  const island3 = sculpted.get(coasts[3])!
  buildSeaStack(far, -17.5, island3.sampleAt(-17.5, -34.0).y - .15, -34.0, random)

  // Low foreground bushes around the existing Home structures.
  for (const [idx, [x, z]] of ([[-12.6, 4.75], [-13, -6.8], [-14.3, 2.3]] as const).entries()) {
    cover.bush([x, 2.18, z], .75 + random() * .35, idx, random)
  }
  const projectIsland = sculpted.get(coasts[4])!
  const vegetation = [
    plantCoast(sampleIsland.obstacle, sampleIslandCoast, samplePlanting, bounds, sampleIsland.outcrops),
    plantCoast(island1.mesh, nearRightCoast, lookoutPlanting, bounds),
    plantCoast(island3.mesh, nwChannelCoast, channelPlanting, bounds),
    plantCoast(projectIsland.mesh, { ...coasts[4], outline: projectIsland.ring }, projectPlanting, bounds),
  ]

  const canopies = new Group()
  canopies.name = 'Island foliage and edge grass'
  canopies.add(sampleIsland.group, cover.build('Island ground cover', wind, true))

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
    vegetation,
  }
}
