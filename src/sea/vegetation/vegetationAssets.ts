const modelUrls = import.meta.glob<string>('../../assets/vegetation/*.glb.gz', {
  eager: true, import: 'default', query: '?url&no-inline',
})

// Signed distance is positive on land. Slope is the upward component of the
// terrain normal. A beach can be far inland on a wide, low sandbar.
export const habitats = {
  tidal: { elevation: [-.61, .42], shore: [-1.35, 1.35], slope: .63 },
  wet: { elevation: [-.25, .8], shore: [-.6, 2.8], slope: .66 },
  upperMarsh: { elevation: [.22, 1.3], shore: [1.25, 4.2], slope: .77 },
  beach: { elevation: [.085, 1.25], shore: [.26, 6], slope: .72 },
  dune: { elevation: [.22, 2.75], shore: [.58, 10], slope: .67 },
  exposed: { elevation: [.36, 8], shore: [.8, 16], slope: .58 },
  grove: { elevation: [.65, 9], shore: [1.3, 40], slope: .71 },
} as const

type Habitat = keyof typeof habitats
type Layer = 'tree' | 'shrub' | 'ground'
type Motion = 'canopy' | 'blades' | 'water' | 'still'
type AssetOptions = {
  anchor?: readonly [number, number, number]
  align?: boolean
  collision?: number
  settle?: number
  shadow?: number
  yaw?: number
  roots?: readonly (readonly [number, number])[]
  crown?: readonly [x: number, z: number, height: number, radius: number]
}

function asset(layer: Layer, biomes: readonly Habitat[], scale: number, footprint: number,
    motion: Motion, options: AssetOptions = {}) {
  return {
    layer, biomes, scale, footprint, motion,
    variation: layer === 'tree' ? .12 : .18,
    distance: layer === 'tree' ? 128 : layer === 'shrub' ? 73 : 41,
    detailDistance: layer === 'tree' ? 31 : layer === 'shrub' ? 20 : 14,
    shadow: options.shadow ?? (layer === 'tree' ? 38 : layer === 'shrub' ? 18 : 0),
    anchor: options.anchor ?? [0, 0, 0] as const,
    align: options.align ?? false,
    collision: options.collision ?? 0,
    settle: options.settle ?? (layer === 'tree' ? .13 : .045),
    yaw: options.yaw,
    roots: options.roots,
    crown: options.crown,
  }
}

// Source names match the user's GLBs. Footprints are root or ground contact
// radii at source scale, with additional canopy spacing applied in the layout.
export const vegetationAssets = {
  'mature-mangrove': asset('tree', ['tidal', 'wet', 'upperMarsh'], .78, 2.05, 'canopy', {
    collision: 1.9, settle: .22, crown: [0, 0, 4.1, 2.55],
    roots: [[1.66,.40],[1.09,1.81],[-.81,1.98],[-2.16,1.2],[-2.15,-.50],[-.87,-1.68],[.62,-2.18],[1.01,-2.13]],
  }),
  'mangrove-sapling': asset('tree', ['tidal', 'wet'], .64, 1.05, 'canopy', {
    collision: .9, settle: .17, crown: [0, 0, 3, 1.25],
    roots: [[1,.06],[.62,.29],[.05,.72],[-.59,.37],[-.46,.1],[-.63,-.63],[.27,-.74]],
  }),
  'mossy-stump': asset('shrub', ['tidal', 'wet', 'upperMarsh'], .61, 1.96, 'still', {
    collision: 1.8, settle: .23,
    roots: [[2.36,.56],[1.82,1.48],[-.22,1.89],[-2.26,.88],[-1.85,-1.57],[.44,-2.1],[1.66,-.86]],
  }),
  'cattail-patch': asset('ground', ['wet', 'tidal'], .62, .44, 'blades'),
  'sea-grass': asset('ground', ['tidal'], .36, .39, 'water'),
  'mossy-shore-rocks': asset('shrub', ['wet', 'exposed'], .83, .95, 'still',
    { collision: .75, settle: .13, align: true }),
  'seed-grass': asset('ground', ['beach', 'dune'], .92, .34, 'blades'),
  'dune-tussock': asset('ground', ['beach', 'dune'], .94, .34, 'blades'),
  'dry-grass': asset('ground', ['beach', 'dune', 'exposed'], .85, .40, 'blades'),
  'spiny-cushion': asset('ground', ['dune', 'exposed'], .73, .28, 'still'),
  'beach-vine': asset('ground', ['beach', 'dune'], .90, .54, 'blades', { align: true }),
  'succulents': asset('ground', ['dune', 'exposed'], .94, .41, 'still', { align: true }),
  'driftwood': asset('ground', ['beach'], 1.38, .51, 'still', { align: true, shadow: 13 }),
  'shells-and-stones': asset('ground', ['beach'], .67, .48, 'still', { align: true, settle: .015 }),
  'sea-grape': asset('shrub', ['dune', 'beach'], 1.02, .38, 'canopy'),
  'hibiscus': asset('shrub', ['dune', 'grove'], .94, .43, 'canopy'),
  'bougainvillea': asset('shrub', ['dune', 'grove'], .94, .55, 'canopy'),
  'agave': asset('shrub', ['dune', 'exposed'], .68, .44, 'blades'),
  'spider-lily': asset('ground', ['dune', 'wet', 'grove'], .79, .40, 'blades'),
  'golden-shrub': asset('shrub', ['dune', 'exposed', 'grove'], .75, .58, 'canopy'),
  'wind-shaped-shrub': asset('shrub', ['dune', 'exposed'], .94, .45, 'canopy',
    { anchor: [-.56, 0, 0], yaw: -.53 }),
  'shore-fern': asset('ground', ['grove', 'dune'], .79, .44, 'blades'),
  'sea-almond-a': asset('tree', ['grove'], .91, .66, 'canopy'),
  'sea-almond-b': asset('tree', ['grove'], .90, .70, 'canopy'),
  'weeping-tree-a': asset('tree', ['grove'], .86, .64, 'canopy'),
  'weeping-tree-b': asset('tree', ['grove'], .83, .64, 'canopy'),
  'screw-pine-a': asset('tree', ['dune', 'exposed', 'grove'], .76, 1.3, 'canopy', {
    settle: .18, crown: [0, 0, 4.9, 2.6], roots: [[1.22,.01],[.34,1.12],[-1.14,.25],[-.49,-.87],[.84,-.95]],
  }),
  'screw-pine-b': asset('tree', ['dune', 'exposed', 'grove'], .78, 1.4, 'canopy', {
    settle: .19, crown: [0, 0, 4.9, 2.7], roots: [[1.32,.01],[.74,.8],[-.59,.99],[-1.25,.27],[-1.03,-.78],[.36,-1.09]],
  }),
  'left-leaning-palm': asset('tree', ['dune', 'exposed'], .86, .45, 'canopy', {
    anchor: [1.02, .13, 0], crown: [-2.4, 0, 4.65, 1.95],
  }),
  'dwarf-palm': asset('tree', ['beach', 'dune'], .79, .52, 'canopy', {
    anchor: [0, .13, 0], crown: [.2, 0, 2.01, 1.55],
  }),
  'shore-leaning-palm': asset('tree', ['beach', 'dune'], .75, .48, 'canopy', {
    anchor: [-1.83, .04, 0], crown: [3.85, 0, 3.7, 2.02],
  }),
  'twin-palms': asset('tree', ['dune', 'grove'], .77, .76, 'canopy', {
    anchor: [0, .13, 0], crown: [-.1, 0, 3.85, 2.7], roots: [[-.55,0],[.54,0],[0,.26],[0,-.26]],
  }),
  'wind-swept-palm': asset('tree', ['dune', 'exposed'], .83, .50, 'canopy',
    { anchor: [-1.28, .13, 0], yaw: -.53, crown: [2.26, 0, 4.08, 1.85] }),
  'triple-palms': asset('tree', ['dune', 'grove'], .79, .74, 'canopy', {
    anchor: [0, .13, 0], crown: [.3, 0, 3.7, 2.75], roots: [[-.54,.2],[.56,.12],[0,-.38],[.35,.49]],
  }),
} as const

export type VegetationId = keyof typeof vegetationAssets

export function vegetationUrl(id: VegetationId) {
  return modelUrls[`../../assets/vegetation/${id}.glb.gz`]
}
