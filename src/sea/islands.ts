import { Group, Object3D } from 'three'
import type { Boundaries } from './collisions'
import { Geometry, randomSequence } from './geometry'
import { radius } from './water'
import { nearRightCoast, nwChannelCoast, originalCoasts as coasts, sampleIslandCoast } from './world'
import { addHomeShore } from './homeShore'
import { type WindUniform } from './foliage'
import { dressIsland } from './tropical'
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
  trunks.push(
    dressIsland(island1.mesh, [
      [19.2,3.7,5.6,3.9,1.6], [21.65,6.9,5.3,.42,1.8], [18.35,8.3,3.9,2.22,1.3],
      [22,3.4,4.4,-.67,1.7], [15.5,7.3,3.6,2.7,1.8],
    ], [
      [15.3,6,1.14],[16.9,7.5,.91],[19,7.6,1.2],[20.4,6.9,.86],[21,7.9,.79],
      [18.5,4.1,1],[20.3,3.2,.86],[23.75,5.24,1.2],[24.4,5.9,.83],[17.6,2.5,.8],
      [15.2,8.3,.83],[22.7,9.4,.92],[21.6,9.8,.61],[19.2,9.7,.78],[16.4,10.5,.6],
    ], [[12.8,2.7],[14.2,2.3],[15.75,3.15],[16.7,4.4]]),
    dressIsland(island3.mesh, [
      [-19,-37,5.2,.48,1.4],[-22,-33.4,4.8,2.1,1.6],[-25.4,-31.5,5,2.9,2.2],
      [-28,-34,4.7,2.25,1.6],[-18.9,-31.9,3.4,.53,1.4],
    ], [
      [-18.7,-33.1,.85],[-20,-32,1.3],[-22.2,-32.7,.94],[-23,-31.2,.82],
      [-24.6,-32.2,1.05],[-26.4,-31.4,1.1],[-27.2,-30.6,.7],[-29,-32,1.1],
      [-30.4,-34.1,1.24],[-19.2,-35.4,.92],[-15.7,-35.6,1.03],
    ]),
    dressIsland(sampleIsland.obstacle, [
      [17,-25.4,4.3,2.58,1.45],[24.7,-29.6,4.4,-1.65,1.85],[25.9,-21.4,3.5,.38,1.52],
    ], [
      [16.1,-24.4,1.02],[17.55,-24.35,.69],[19.1,-24.3,1.12],[20.8,-24,.74],
      [21.9,-23.25,1.1],[23.3,-23.6,.94],[24,-22.2,1.16],[25,-22.6,.69],
      [26.2,-23.1,.97],[27.6,-22.9,1.21],[28.1,-24.9,.9],[25.6,-20.9,.98],
      [24.3,-21,.65],[29.2,-27.3,1.1],[13.1,-25,.73],[16,-28,.88],
    ]),
  )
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

  // Leave the exhibition footprints open. The taller palms sit in groups
  // on either side of the arrival path with small fans around their feet.
  for (const land of coasts.slice(4)) {
    const built = sculpted.get(land)!
    const profile = islandProfileFor(land)
    const palms: number[][] = [], fans: number[][] = []
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4
      const r = radius(a, land.x) * (.58 + random() * .25)
      const x = land.x + land.rx * r * Math.cos(a)
      const z = land.z + land.rz * r * Math.sin(a)
      if (profile.clearZone?.(x,z) || built.sampleAt(x,z).d < 2.4) continue
      if (palms.some(([u,v]) => Math.hypot(x-u,z-v) < 4)) continue
      palms.push([x,z,3.9 + random() * 3.6,a + random() - .5,1.1 + random() * 1.6])
      for (let j = 0; j < 5; j++) {
        const angle = a + random() * 4 - 2, offset = .7 + random() * 2.3
        const u = x + Math.cos(angle) * offset, v = z + Math.sin(angle) * offset
        if (!profile.clearZone?.(u,v)) fans.push([u,v,.72 + random() * .72])
      }
    }
    trunks.push(dressIsland(built.mesh, palms, fans))
  }

  return {
    trunks,
    canopies,
    vegetation,
  }
}
