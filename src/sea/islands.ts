import { Group, Object3D } from 'three'
import type { Boundaries } from './collisions'
import { Geometry, randomSequence } from './geometry'
import { radius } from './water'
import { labFrame, yardFrame, nearRightCoast, nwChannelCoast, originalCoasts as coasts, sampleIslandCoast } from './world'
import { addHomeShore } from './homeShore'
import { type WindUniform } from './foliage'
import { TreeGroveBuilder } from './treeKit'
import { limestoneStart } from './rockKit'
import { dressIsland, islandGround } from './tropical'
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
    dressIsland(island1.mesh, wind, [
      [19.2,3.7,5.6,3.9,1.6], [21.65,6.9,5.3,.42,1.8], [18.35,8.3,3.9,2.22,1.3],
      [22,3.4,4.4,-.67,1.7], [15.5,7.3,3.6,2.7,1.8],
    ], [
      [15.3,6,1.14],[16.9,7.5,.91],[19,7.6,1.2],[20.4,6.9,.86],[21,7.9,.79],
      [18.5,4.1,1],[20.3,3.2,.86],[23.75,5.24,1.2],[24.4,5.9,.83],[17.6,2.5,.8],
      [15.2,8.3,.83],[22.7,9.4,.92],[21.6,9.8,.61],[19.2,9.7,.78],[16.4,10.5,.6],
    ], [[12.8,2.7],[14.2,2.3],[15.75,3.15],[16.7,4.4]]),
    dressIsland(island3.mesh, wind, [
      [-19,-37,5.2,.48,1.4],[-22,-33.4,4.8,2.1,1.6],[-25.4,-31.5,5,2.9,2.2],
      [-28,-34,4.7,2.25,1.6],[-18.9,-31.9,3.4,.53,1.4],
    ], [
      [-18.7,-33.1,.85],[-20,-32,1.3],[-22.2,-32.7,.94],[-23,-31.2,.82],
      [-24.6,-32.2,1.05],[-26.4,-31.4,1.1],[-27.2,-30.6,.7],[-29,-32,1.1],
      [-30.4,-34.1,1.24],[-19.2,-35.4,.92],[-15.7,-35.6,1.03],
    ]),
    dressIsland(sampleIsland.obstacle, wind, [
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
  const grove = new TreeGroveBuilder(low)
  const thickets: [typeof island1.mesh, number, number, number][] = [
    [island1.mesh,22.5,5.3,3.6], [island1.mesh,19.8,8.7,2.6],
    [island3.mesh,-29,-37,4.6], [island3.mesh,-24,-37.6,3.8],
    [sampleIsland.obstacle,22.6,-27.6,4.4], [sampleIsland.obstacle,26.9,-26,3.5],
  ]
  const understory = randomSequence(36145)
  for (const [mesh,x,z,height] of thickets) {
    const ground = islandGround(mesh)
    const y = ground(x,z)
    if (y === undefined) continue
    grove.add(x,y,z,height,'wide',Math.floor(understory()*1e7))
    for (let i = 0; i < 15; i++) {
      const r = .4 + understory()*1.8, a = i * 2.4
      const u = x + r*Math.cos(a), v = z + r*Math.sin(a)
      const h = ground(u,v)
      if (!h || h < .84 || (mesh === island3.mesh && island3.trail!.distance(u,v) < 1.1)) continue
      if (i % 5 === 0) cover.bush([u,h-.11,v],.95,i/5,understory)
      else cover.fern([u,h-.05,v],1.28,understory)
    }
  }
  // Low flowering drifts follow the grass lip. Step down towards the
  // sand, leaving the landing, plank trail and lookout entrances clear.
  const borders: [typeof island1.mesh, number, number, number, number][] = [
    [sampleIsland.obstacle,17.6,-24.4,1.16,1], [sampleIsland.obstacle,19,-23.9,.92,1],
    [sampleIsland.obstacle,22.8,-23.5,1.25,4], [sampleIsland.obstacle,24,-22.8,.94,4],
    [sampleIsland.obstacle,26.5,-22.7,1.12,3], [sampleIsland.obstacle,27.9,-24,1.28,0],
    [island1.mesh,16.1,6.7,1.03,3], [island1.mesh,18,7.8,1.3,1],
    [island1.mesh,20.2,8.6,1.09,1], [island1.mesh,22.7,6,1.12,4],
    [island3.mesh,-21.7,-32,1.32,1], [island3.mesh,-24.3,-32.6,1.4,3],
    [island3.mesh,-27,-32.7,1.16,4], [island3.mesh,-29,-32.8,1.04,4],
    [island3.mesh,-18.7,-36.4,1.22,3], [island3.mesh,-19.8,-37.5,.94,3],
    [sampleIsland.obstacle,24.3,-25.3,1.3,0], [sampleIsland.obstacle,21.8,-25.7,1.14,3],
    [sampleIsland.obstacle,17.3,-26.2,.92,0], [island1.mesh,19.4,3.5,1.15,4],
  ]
  const garden = randomSequence(92273)
  for (const [terrain,x,z,size,palette] of borders) {
    const height = islandGround(terrain)
    for (let i = 0; i < 5; i++) {
      const u = x + (garden()-.5)*1.54, v = z + i*.19
      const y = height(u,v)
      if (y === undefined || y < .36 || (terrain === island3.mesh && island3.trail!.distance(u,v)<1.1)) continue
      if (i < 2) cover.bush([u,y-.08,v],size*(1-i*.28),palette,garden)
      else if (i === 2) cover.flower([u,y-.03,v],size,garden)
      else cover.fern([u,y-.05,v],size*1.24,garden)
    }
  }
  // Plant asymmetric groups on the two shoulders of each trail, with
  // smaller trees and low fans toward the sheltered sand.
  const clusters = [
    [[-17,-94],[-10,-97],[-2,-96],[9,-87],[16,-92],[3,-101]],
    [[43,-49],[39,-42],[39,-64],[55,-65],[64,-60],[69,-51],[73,-40],[57,-71]],
    [[-79,-35],[-76,-48],[-84,-54],[-66,-57],[-62,-65],[-74,-68],[-53,-43],[-56,-32],[-85,-43]],
  ]
  for (const [index,land] of coasts.slice(4).entries()) {
    const built = sculpted.get(land)!
    const profile = islandProfileFor(land)
    const ground = islandGround(built.mesh)
    const palms: number[][] = [], fans: number[][] = [], trees: number[][] = []
    const free = (x: number,z: number,space: number) =>
      !profile.clearZone?.(x,z) && built.trail!.distance(x,z) > space &&
      !(index === 0 && x > -12 && x < 4.5 && z > -90)
    const clear = (x: number,z: number) => !trees.some(([u,v]) => Math.hypot(x-u,z-v) < 3.1)
    for (const [u0,v0] of clusters[index]) {
      const {x:cx,z:cz}=index===0?{x:u0,z:v0}:(index===1?labFrame:yardFrame).point(u0,v0)
      for (let j = 0; j < 30; j++) {
        const angle = j * 2.4 + cx, r = j === 0 ? 0 : 1.4 + random() * 4.1
        const x = cx + Math.cos(angle)*r, z = cz + Math.sin(angle)*r
        const tree = j < 6
        if (!free(x,z,tree ? 2.65 : 1.46) || (tree && !clear(x,z))) continue
        const y = ground(x,z)
        if (y === undefined || y < .86) continue
        if (tree) {
          trees.push([x,z])
          if (j < 2) {
            grove.add(x,y,z,j ? 4.5 : 6.3,j ? 'young' : 'wide',Math.floor(random()*1e8))
          } else palms.push([x,z,4.5 + random()*3,angle,1.2 + random()])
        } else if (j % 6 === 0) {
          cover.bush([x,y-.13,z],1.05 + random()*.65,j % 5,random)
        } else if (j % 4 === 0) {
          cover.flower([x,y-.03,z],1.35,random)
          cover.fern([x,y-.04,z],1.5,random)
        } else fans.push([x,z,.85 + random()*1.15])
      }
    }
    // Broken ledges on the uphill side of the footpath.
    const [sx,sz] = profile.spur!
    for (let i = 0; i < 9; i++) {
      const a = i * .34 + .2
      const x = sx + 4.1*Math.cos(a), z = sz + 3.6*Math.sin(a)
      const y = ground(x,z)
      if (!free(x,z,2.45) || y === undefined || y < 1.5) continue
      const scale = .7 + understory()*.72
      far.rock([x,y-.38,z],[scale*1.28,scale*1.22,scale],i%2 ? 0x9cbbb4 : 0xc8d8c7,
        [.12,-a,.08],limestoneStart+i%4)
    }
    // Frame the back of the pocket beach with two limestone shoulders.
    for (const side of [-1,1]) {
      const a = profile.coveAngle + side * .31
      const r = radius(a, land.x)
      for (let j = 0; j < 5; j++) {
        const t = a + side * .055 * j
        const x = land.x + (land.rx*r - 3 - j*.54) * Math.cos(t)
        const z = land.z + (land.rz*r - 3 - j*.54) * Math.sin(t)
        const y = ground(x,z)
        if (!free(x,z,2) || y === undefined || y < .32) continue
        const h = 1.25 + random()*1.35
        far.rock([x,y-.3,z],[1.65,h,1.42],j%2 ? 0xb0c7c5 : 0xe3e6d7,[.16,a,.14],limestoneStart+j)
      }
    }
    for (let i = 0; i < 42; i++) {
      const a = i * 2.4, r = radius(a, land.x) * (.67 + random() * .19)
      const x = land.x + land.rx*r*Math.cos(a), z = land.z + land.rz*r*Math.sin(a)
      if (!free(x,z,2.6) || !clear(x,z) || built.sampleAt(x,z).d < 2.4) continue
      const y = ground(x,z)
      if (y === undefined || y < .78) continue
      trees.push([x,z])
      palms.push([x,z,3.9 + random()*3.6,a + random() - .5,1.1 + random()*1.6])
      for (let j = 0; j < 5; j++) {
        const angle = a + random() * 4 - 2, offset = .7 + random() * 2.3
        const u = x + Math.cos(angle)*offset, v = z + Math.sin(angle)*offset
        if (free(u,v,1.5) && built.sampleAt(u,v).y > .8) fans.push([u,v,.72 + random()*.72])
      }
    }
    trunks.push(dressIsland(built.mesh, wind, palms, fans))
  }
  canopies.add(sampleIsland.group, cover.build('Island ground cover', wind, true),
    grove.build('Ridge groves',wind).group)

  return {
    trunks,
    canopies,
    vegetation,
  }
}
