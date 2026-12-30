import { Matrix4, Quaternion, Raycaster, Vector3, type Mesh, type Object3D } from 'three'
import type { Boundaries } from './collisions'
import { randomSequence } from './geometry'
import type { Coast } from './oceanFields'
import { geographicRoutes, passages } from './routes'
import { destinations } from './world'
import { habitats, vegetationAssets, type VegetationId } from './vegetationAssets'

export type VegetationPlacement = { id: VegetationId; x: number; z: number; matrix: Matrix4 }
type SiteCoast = Coast & { outline: NonNullable<Coast['outline']>; dx?:number; dz?:number }
type Specimen = readonly [id: VegetationId, x: number, z: number, scale?: number, yaw?: number]
type Patch = readonly [x: number, z: number, radius: number, count: number, mix: readonly VegetationId[],
  depth?: number, bearing?: number]
type Planting = {
  specimens: readonly Specimen[]
  patches: readonly Patch[]
  clear?: (x: number, z: number) => boolean
}

const duneGrass: readonly VegetationId[] = ['dune-tussock', 'seed-grass', 'dune-tussock', 'dry-grass']
const cliffGrass: readonly VegetationId[] = ['dry-grass', 'dry-grass', 'agave', 'spiny-cushion']
const ferns: readonly VegetationId[] = ['shore-fern', 'shore-fern', 'shore-fern', 'golden-shrub']
const reeds = ['cattail-patch'] as const
const eelgrass = ['sea-grass'] as const

export const samplePlanting: Planting = {
  specimens: [
    // Group of 5 palms (1.5–2x scale, mixed heights) crowning the northwest/north hill & ridge.
    ['left-leaning-palm', 23.6, -28.2, 1.90, -.55],
    ['wind-swept-palm', 20.6, -26.8, 1.65, .85],
    ['left-leaning-palm', 25.0, -25.8, 1.50, 2.25],
    ['wind-swept-palm', 19.6, -28.6, 1.52, -1.95],
    ['dwarf-palm', 22.0, -25.2, 1.72, .45],

    // Distinct Group of 3 palms (1.5–2x scale, mixed heights) on the eastern/southeast grass shoulder.
    ['wind-swept-palm', 28.4, -22.6, 1.80, .35],
    ['left-leaning-palm', 29.8, -24.5, 1.54, 1.95],
    ['dwarf-palm', 26.8, -23.9, 1.64, -.95],

    // Lush coastal bushes & large ferns ringing every bevel edge of the grass plateau.
    ['sea-grape', 18.8, -25.8, 1.42],
    ['bougainvillea', 19.4, -24.0, 1.28],
    ['hibiscus', 22.0, -22.4, 1.32],
    ['sea-grape', 24.8, -22.0, 1.38],
    ['golden-shrub', 27.2, -21.8, 1.25],
    ['hibiscus', 29.4, -25.8, 1.26],
    ['bougainvillea', 27.6, -28.4, 1.28],
    ['sea-grape', 24.6, -29.8, 1.36],
    ['golden-shrub', 21.4, -29.8, 1.24],

    // Large edge ferns (1.5–1.85x) along front, sides and back of the grass rim.
    ['shore-fern', 18.4, -24.6, 1.72],
    ['shore-fern', 20.6, -22.8, 1.78],
    ['shore-fern', 23.4, -21.8, 1.70],
    ['shore-fern', 26.2, -21.6, 1.78],
    ['shore-fern', 28.2, -23.8, 1.65],
    ['shore-fern', 29.8, -24.8, 1.72],
    ['shore-fern', 28.8, -27.2, 1.68],
    ['shore-fern', 26.2, -29.2, 1.76],
    ['shore-fern', 23.2, -29.8, 1.72],
    ['shore-fern', 20.2, -29.2, 1.68],
    ['shore-fern', 18.6, -27.4, 1.74],
  ],
  patches: [
    // Extra dense ferns & edge shrubs along the curving grass plateau border.
    [22.4, -22.2, 1.9, 7, ['shore-fern', 'shore-fern', 'sea-grape', 'hibiscus'], .95, -.25],
    [27.8, -22.6, 1.8, 6, ['shore-fern', 'shore-fern', 'sea-grape'], .90, .75],
    [25.6, -29.2, 2.0, 7, ['shore-fern', 'golden-shrub', 'bougainvillea', 'shore-fern'], 1.0, -.45],
    [19.2, -27.2, 1.8, 6, ['shore-fern', 'sea-grape', 'shore-fern'], .95, 1.15],
  ],
  clear: (x, z) =>
    Math.hypot(x - 15.8, z + 20.0) < 2.3
    || Math.hypot(x - 12.1, z + 26.5) < 2.1
    || Math.hypot(x - 30.8, z + 20.4) < 2.0
    || Math.hypot(x - 21.8, z + 20.6) < 1.6
    || Math.hypot(x - 18.4, z + 21.0) < 1.45
    || Math.hypot(x - 20.4, z + 21.8) < 1.35,
}

export const lookoutPlanting: Planting = {
  specimens: [
    ['wind-swept-palm', 23.35, 8.28, .91, .65], ['dwarf-palm', 14.45, 3.18, .76, 1.3],
    ['wind-shaped-shrub', 14.15, 7.1], ['agave', 13.7, 4.1, .92],
    ['sea-grape', 16.35, 1.55, .91], ['golden-shrub', 21.3, 5.2, .86],
  ],
  patches: [[14.2, 4.6, 1.75, 5, cliffGrass, .78, 1.37],
    [16.1, 1.6, 1.48, 5, duneGrass, .74, -.51],
    [21.4, 6.4, 1.86, 6, ['wind-shaped-shrub', 'dry-grass', 'golden-shrub'], .9, .6]],
  clear: (x, z) => Math.hypot(x - 16.8, z - 4.8) < 2.55,
}

export const channelPlanting: Planting = {
  specimens: [
    ['sea-almond-a', -26.55, -36.8, .96, -.43], ['sea-almond-b', -31, -38.7, .82, 1.6],
    ['weeping-tree-a', -22.2, -38.85, .84, 2.18], ['spider-lily', -25.35, -35.65, .81],
    ['golden-shrub', -25.1, -36.05], ['sea-grape', -20.0, -32.7, .81],
  ],
  patches: [[-26.3, -35.8, 1.95, 9, ferns, .78, -.52], [-27.35, -38.95, 2.4, 8, ferns, 1.3, .49],
    [-20.5, -33.05, 1.45, 4, ['dry-grass', 'agave', 'spiny-cushion'], .57, -.67]],
  clear: (x, z) => Math.hypot(x + 17.5, z + 34) < 3.1,
}

export const projectPlanting: Planting = {
  specimens: [['sea-almond-b', 15.15, -89.7, .89, .42], ['sea-almond-a', -21.25, -89.5, .92, 2.4],
    ['weeping-tree-a', -24.3, -95.1, .84, 1.73], ['hibiscus', 14.4, -87.9, .89],
    ['golden-shrub', -20.5, -87.9, .9]],
  patches: [[15.75, -88.6, 2.3, 7, ferns, 1.1, -.55], [-22.5, -90.25, 2.4, 7, ferns, 1.2, -.42]],
  clear: (x, z) => x > -17.8 && x < 12.8 && z > -88.5,
}

export const bankPlanting: Readonly<Partial<Record<string, Planting>>> = {
  'Mangrove shoals': {
    specimens: [
      ['mature-mangrove', 79.5, 22, .92, 1.16], ['mature-mangrove', 83.25, 16.45, .9, 2.15],
      ['mature-mangrove', 88.3, 25.3, .9, -.7], ['mangrove-sapling', 81.0, 25.2, .9, -.43],
      ['mangrove-sapling', 86.1, 16.8, .86, 1.03], ['mossy-stump', 85.5, 27, .81, 1.05],
      ['mossy-shore-rocks', 91.25, 23.6, .83, 2.82], ['spider-lily', 82.6, 24.2, .87],
    ],
    patches: [
      [79.15, 24.65, 2.4, 8, reeds, .43, .86], [86.5, 26.4, 2.15, 7, reeds, .55, -.4],
      [83.65, 15.65, 1.7, 7, reeds, .5, .08],
      [77.65, 24.15, 1.45, 4, eelgrass, .63, 1.3], [86.6, 28.05, 1.65, 6, eelgrass, .52, -.25],
      [82.35, 23.96, 1.6, 6, ['shore-fern', 'shore-fern', 'shore-fern', 'sea-grape'], .82, .37],
    ],
  },
  'Eastern mangrove bank': {
    specimens: [['mature-mangrove', 115.9, 24.3, .98, .9], ['mature-mangrove', 128, 27.5, .89, -1.7],
      ['mangrove-sapling', 116.0, 27.9, .84, .42], ['mangrove-sapling', 128.65, 29.65, .92, 2.3],
      ['mossy-stump', 122.75, 32.6, .79, -.6], ['mossy-shore-rocks', 118.8, 29.9, .91]],
    patches: [[115.0, 26.2, 2.3, 7, reeds, .6, 1.08], [120.9, 22.1, 2.2, 7, reeds, .57, -.28],
      [127.1, 32.0, 2.1, 8, reeds, .6, -.72], [117.45, 32.55, 1.7, 5, eelgrass, .61, .78],
      [122.3, 28.7, 2.4, 8, ['sea-grape', 'shore-fern', 'shore-fern', 'spider-lily'], .92, -.34]],
  },
  'Waterfall headland': {
    specimens: [['weeping-tree-b', 38.0, 11.5, .87, .83], ['screw-pine-a', 34.5, 10.5, .83, 1.10],
      ['weeping-tree-a', 53.65, 12.9, .89, -1.03],
      ['screw-pine-b', 58.15, 13.65, .90, 1.6], ['sea-almond-a', 49.4, 7.55, .88, -.3],
      ['mossy-shore-rocks', 42.1, 14.05, .90], ['mossy-shore-rocks', 51.15, 21.8, .85],
      ['hibiscus', 55.4, 13.6, .82], ['bougainvillea', 35.75, 12.6, .83]],
    patches: [[37.7, 11.9, 2.55, 9, ferns, 1.08, -.37], [54.9, 13.13, 2.48, 9, ferns, 1.06, .31],
      [49.5, 8.18, 2.2, 7, ferns, 1.18, -.11], [58.9, 13.9, 2.2, 7, ['shore-fern', 'spider-lily', 'sea-grape'], .88, .6]],
    clear: (x, z) => Math.abs(x - 44) < 3.75 && z > 10.8,
  },
  'Shipwreck headland': {
    specimens: [['wind-swept-palm', -82.8, 44.3, .91, 1.45], ['screw-pine-b', -90.4, 37.6, .93, -.7],
      ['wind-shaped-shrub', -81.0, 44.85], ['agave', -83.35, 43.96], ['sea-almond-b', -97.8, 40.5, .81, .62]],
    patches: [[-83.0, 45.75, 2.4, 8, cliffGrass, .8, .49], [-90.5, 38.2, 2.85, 8, cliffGrass, 1.15, -.63],
      [-80.7, 34.0, 3.85, 9, ['sea-grape', 'dry-grass', 'wind-shaped-shrub'], 1.12, .51]],
    clear: (x, z) => x > -79 && z > 34.5 && z < 46.6,
  },
  'Southwest sandbar': {
    specimens: [['shore-leaning-palm', -101.1, 74.5, .9, -.45], ['dwarf-palm', -95.4, 74.85, .85, -.78],
      ['sea-grape', -85.1, 75.8, .88], ['driftwood', -89.65, 72.15, .92, .1],
      ['shells-and-stones', -100.4, 71.68, .84], ['succulents', -86.2, 75.7, .88]],
    patches: [[-98.0, 74.15, 3.5, 9, duneGrass, .66, .06], [-85.8, 75.25, 2.6, 8, ['beach-vine', 'dune-tussock', 'sea-grape'], .84, -.24],
      [-75.3, 75.2, 2.8, 8, duneGrass, .68, -.17]],
  },
  'Fishing Village': {
    specimens: [['twin-palms', 103.1, -.3, .83, 1.32], ['sea-almond-b', 110, -3.5, .86, -.29],
      ['triple-palms', 114.2, 8.45, .86, 2.3], ['hibiscus', 107.7, 9.15, .88],
      ['bougainvillea', 104.85, 1.65, .85], ['spider-lily', 104.45, 9.15, .77]],
    patches: [[108.0, 9.05, 2.3, 8, ['spider-lily', 'sea-grape', 'shore-fern'], .68, .38],
      [103.3, -.35, 2.15, 7, ['sea-grape', 'dune-tussock', 'shore-fern'], .75, -.62]],
    clear: (x, z) => x < 110 && Math.abs(z - 5.5) < 3.2,
  },
}

type Point = { x: number; z: number }
const distanceToSegment = (x: number, z: number, a: Point, b: Point) => {
  const dx = b.x - a.x, dz = b.z - a.z
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz)
}
const lanes = [...passages, ...geographicRoutes].flatMap(({ points }) =>
  points.slice(1).map((end, i) => [points[i], end] as const))

function shorelineDistance(x: number, z: number, outline: SiteCoast['outline']) {
  let distance = Infinity
  let inland = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, az] = outline[j], [bx, bz] = outline[i]
    distance = Math.min(distance, distanceToSegment(x, z, { x: ax, z: az }, { x: bx, z: bz }))
    if ((az > z) !== (bz > z) && x < ax + (z - az) * (bx - ax) / (bz - az)) inland = !inland
  }
  return inland ? distance : -distance
}

export function placePlanting(plan:Planting,dx:number,dz:number):Planting{
  return {
    specimens:plan.specimens.map(([id,x,z,...rest])=>[id,x+dx,z+dz,...rest]),
    patches:plan.patches.map(([x,z,...rest])=>[x+dx,z+dz,...rest]),
    clear:plan.clear && ((x,z)=>plan.clear!(x-dx,z-dz)),
  }
}

export function plantCoast(terrain: Mesh, coast: SiteCoast, planting: Planting, bounds: Boundaries,
    outcrops?: Object3D) {
  const random = randomSequence(Math.round(64733 + (coast.x-(coast.dx??0))*79 + (coast.z-(coast.dz??0))*361))
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  const up = new Vector3(0, 1, 0)
  const foot = new Vector3()
  const placements: VegetationPlacement[] = []
  const occupied: { x: number; z: number; radius: number }[] = []
  const crowns: { x: number; y: number; z: number; radius: number }[] = []
  terrain.updateWorldMatrix(true, false)
  outcrops?.updateWorldMatrix(true, true)
  const sample = (x: number, z: number) => {
    ray.ray.origin.set(x, 24, z)
    return ray.intersectObject(terrain, false)[0]
  }

  function place(id: VegetationId, x: number, z: number, scale: number, yaw: number) {
    const plant = vegetationAssets[id]
    const tree = plant.layer === 'tree'
    const radius = plant.footprint * scale
    if (planting.clear?.(x, z) ||
        destinations.some(dock => dock.enabled && distanceToSegment(x, z, dock.dock, dock.spawn) < radius + (tree ? 7 : 4)) ||
        occupied.some(other => Math.hypot(other.x - x, other.z - z) < (other.radius + radius) * .94)) return false
    const distance = shorelineDistance(x, z, coast.outline)
    const tidalRoots = plant.roots !== undefined && plant.biomes.some(biome => biome === 'tidal')
    const tidalPlant = tidalRoots || id === 'cattail-patch' || id === 'sea-grass'
    if (id === 'sea-grass' && (distance > -.23 || distance < -1.15)) return false
    if (id === 'cattail-patch' && distance < -.16) return false
    if (tidalRoots && distance < .22 * radius) return false
    // Hard roots may straddle the waterline. Keep their simplified contacts
    // clear of the marked lanes even when a grove sits at the edge of a cove.
    const collider = plant.collision * scale
    if (distance < collider && collider > 0 &&
        lanes.some(([a, b]) => distanceToSegment(x, z, a, b) < collider + 3.75)) return false
    if (!tidalPlant && distance < radius * .88) return false
    const hit = sample(x, z)
    if (!hit?.face) return false
    const normal = hit.face.normal.clone().transformDirection(terrain.matrixWorld)
    if (normal.y < 0) normal.negate()
    const y = hit.point.y
    if (id === 'sea-grass' && y > -.19) return false
    if (!tidalPlant && normal.y < (plant.align ? .79 : tree ? .77 : .84)) return false
    if (!plant.biomes.some(name => {
      const habitat = habitats[name]
      return y >= habitat.elevation[0] && y <= habitat.elevation[1] &&
        distance >= habitat.shore[0] && distance <= habitat.shore[1] && normal.y >= habitat.slope
    })) return false

    // Seat the authored feet against the actual triangles. Roots can enter
    // shallow water, but even the seaward tips must reach the submerged bank.
    const orientation = new Quaternion()
    if (plant.align) orientation.setFromUnitVectors(up, normal)
    orientation.multiply(new Quaternion().setFromAxisAngle(up, yaw))
    let seat = y - plant.settle * scale
    const edgeRadius = plant.footprint * .74
    const supports = plant.roots ?? [[edgeRadius, 0], [-edgeRadius, 0], [0, edgeRadius], [0, -edgeRadius]]
    for (const [dx, dz] of [[0, 0], ...supports]) {
      foot.set(dx * scale, 0, dz * scale).applyQuaternion(orientation)
      const edgeX = x + foot.x, edgeZ = z + foot.z
      const edge = sample(edgeX, edgeZ)
      if (!edge || planting.clear?.(edgeX, edgeZ)) return false
      const ground = edge.point.y
      if (outcrops && ray.intersectObject(outcrops, true).some(hit => hit.point.y > ground + .08)) return false
      const air = tidalRoots && ground < -.18 ? .105 : .045
      seat = Math.min(seat, ground - foot.y + air)
      if (ground - foot.y - y > (tidalRoots ? .54 : plant.align ? .16 : .29)) return false
    }
    const maxSink = tidalRoots ? Math.min(.58, scale * .62) : plant.roots ? .25 : tree ? .25 : .15
    if (y - seat > maxSink) return false
    if (tree) {
      const [cx, cz, cy, width] = plant.crown ?? [0, 0, 4.2, 2.8]
      foot.set(cx * scale, cy * scale, cz * scale).applyQuaternion(orientation)
      const crown = { x: x + foot.x, y: seat + foot.y, z: z + foot.z, radius: width * scale }
      if (crowns.some(other => Math.abs(other.y - crown.y) < 1.65 &&
          Math.hypot(other.x - crown.x, other.z - crown.z) < (other.radius + crown.radius) * .81)) return false
      crowns.push(crown)
    }
    placements.push({ id, x, z, matrix: new Matrix4().compose(
      new Vector3(x, seat, z), orientation, new Vector3(scale, scale, scale),
    ) })
    occupied.push({ x, z, radius })
    if (collider > 0 && collider > distance) bounds.circle(x, z, collider)
    return true
  }

  for (const [id, x, z, multiplier = 1, heading] of planting.specimens) {
    const plant = vegetationAssets[id]
    const scale = multiplier * plant.scale
    const yaw = heading ?? plant.yaw ?? .72
    if (place(id, x, z, scale, yaw)) continue
    // Different terrain tessellation can move a facet edge. Keep authored
    // specimens within their planting pocket and preserve their heading.
    for (let i = 0; i < 32; i++) {
      const a = i * 2.39996, r = .235 * Math.sqrt(i + 1)
      if (place(id, x + r * Math.cos(a), z + r * Math.sin(a), scale, yaw)) break
    }
  }
  for (const [x, z, extent, count, mix, depth = extent, bearing = 0] of planting.patches) {
    const c = Math.cos(bearing), s = Math.sin(bearing)
    let placed = 0
    for (let i = 0; i < count * 12 && placed < count; i++) {
      const a = random() * Math.PI * 2, r = random() ** .75
      const id = mix[Math.floor(random() * mix.length)]
      const plant = vegetationAssets[id]
      const u = extent * r * Math.cos(a), v = depth * r * Math.sin(a)
      const scale = plant.scale * (1 + plant.variation * (2 * random() - 1))
      const yaw = plant.yaw === undefined ? random() * Math.PI * 2 : plant.yaw + (random() - .5) * .65
      if (place(id, x + u * c - v * s, z + u * s + v * c, scale, yaw)) placed++
    }
  }
  return placements
}
