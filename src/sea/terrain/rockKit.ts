import { BufferAttribute, BufferGeometry, IcosahedronGeometry, Vector3 } from 'three'
import { randomSequence, type Point } from './geometry'

export const coastalRockPalette = [
  0xc9e0e0,
  0xd0e8df,
  0xbad6dc,
  0xd8ebe4,
  0xb6d2d8,
  0xc7dcdd,
] as const

type Plane = { nx: number; ny: number; nz: number; dist: number }

const shapeSpecs: readonly {
  scale: [number, number, number]
  shearX: number
  shearZ: number
  planes: readonly Plane[]
  jitter: number
}[] = [
  // 0: Flat-topped strata boulder with broad base
  {
    scale: [1.22, .86, 1.05],
    shearX: .12,
    shearZ: -.06,
    jitter: .11,
    planes: [
      { nx: 0, ny: 1, nz: 0, dist: .62 },
      { nx: .85, ny: .45, nz: .25, dist: .78 },
      { nx: -.82, ny: .38, nz: -.35, dist: .76 },
      { nx: .15, ny: .35, nz: .92, dist: .80 },
      { nx: -.25, ny: .42, nz: -.87, dist: .77 },
      { nx: 0, ny: -1, nz: 0, dist: .72 },
    ],
  },
  // 1: Tall angular crag / sea-stack block
  {
    scale: [.92, 1.32, .88],
    shearX: .22,
    shearZ: .10,
    jitter: .13,
    planes: [
      { nx: .35, ny: .88, nz: .32, dist: .72 },
      { nx: -.75, ny: .52, nz: .40, dist: .74 },
      { nx: .78, ny: .28, nz: -.55, dist: .72 },
      { nx: -.25, ny: .20, nz: -.94, dist: .75 },
      { nx: .20, ny: -.15, nz: .96, dist: .78 },
      { nx: 0, ny: -1, nz: 0, dist: .82 },
    ],
  },
  // 2: Squat cliff buttress wedge (steep sheer face + tapered tail)
  {
    scale: [1.30, .92, .96],
    shearX: -.18,
    shearZ: .08,
    jitter: .10,
    planes: [
      { nx: .94, ny: .28, nz: .18, dist: .68 },
      { nx: -.68, ny: .68, nz: -.26, dist: .74 },
      { nx: -.15, ny: .82, nz: .55, dist: .76 },
      { nx: .12, ny: .35, nz: -.92, dist: .78 },
      { nx: -.20, ny: -.88, nz: .42, dist: .74 },
    ],
  },
  // 3: Split twin-facet coastal slab
  {
    scale: [1.36, .72, 1.18],
    shearX: .08,
    shearZ: -.14,
    jitter: .09,
    planes: [
      { nx: .32, ny: .92, nz: -.22, dist: .64 },
      { nx: -.48, ny: .84, nz: .24, dist: .66 },
      { nx: .88, ny: .18, nz: .44, dist: .78 },
      { nx: -.82, ny: .24, nz: -.52, dist: .76 },
      { nx: 0, ny: -1, nz: 0, dist: .64 },
    ],
  },
  // 4: Weathered chamfered beach cobble
  {
    scale: [1.14, .82, 1.10],
    shearX: .05,
    shearZ: .07,
    jitter: .07,
    planes: [
      { nx: .12, ny: .96, nz: .24, dist: .72 },
      { nx: .80, ny: .45, nz: -.38, dist: .82 },
      { nx: -.78, ny: .42, nz: .46, dist: .82 },
      { nx: -.35, ny: .52, nz: -.78, dist: .80 },
      { nx: .32, ny: .48, nz: .82, dist: .82 },
      { nx: 0, ny: -1, nz: 0, dist: .70 },
    ],
  },
  // 5: Jagged tri-ridge outcrop
  {
    scale: [1.08, 1.12, 1.24],
    shearX: -.12,
    shearZ: .18,
    jitter: .14,
    planes: [
      { nx: -.22, ny: .90, nz: .38, dist: .68 },
      { nx: .86, ny: .42, nz: .28, dist: .70 },
      { nx: -.44, ny: .34, nz: -.83, dist: .72 },
      { nx: -.84, ny: .22, nz: .49, dist: .75 },
      { nx: .38, ny: .18, nz: .91, dist: .74 },
      { nx: 0, ny: -1, nz: 0, dist: .76 },
    ],
  },
]

function buildRockVariant(variant: number): BufferGeometry {
  const spec = shapeSpecs[variant % shapeSpecs.length]
  const rand = randomSequence(8801 + variant * 997)
  // Icosahedron(1, 1) provides natural flat facets with chamfered transition strips
  // once vertices are clipped onto asymmetric cleavage planes.
  const base = new IcosahedronGeometry(1, 1)
  const src = base.getAttribute('position')

  // Weld coincident vertices first so adjacent facets stay watertight.
  const unique: Vector3[] = []
  const keyToIdx = new Map<string, number>()
  const indexMap: number[] = []
  for (let i = 0; i < src.count; i++) {
    const x = src.getX(i), y = src.getY(i), z = src.getZ(i)
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`
    let idx = keyToIdx.get(key)
    if (idx === undefined) {
      idx = unique.length
      keyToIdx.set(key, idx)
      unique.push(new Vector3(x, y, z))
    }
    indexMap.push(idx)
  }

  for (const v of unique) {
    v.normalize()
    const noise = 1 + (rand() - .5) * 2 * spec.jitter
    v.multiplyScalar(noise)
    // Softly clip onto cleavage planes, leaving chamfered bevels where planes meet.
    for (const p of spec.planes) {
      const proj = v.x * p.nx + v.y * p.ny + v.z * p.nz
      if (proj > p.dist) {
        const excess = proj - p.dist
        // Leave a slight chamfer ramp instead of razor clipping.
        const push = excess * .84
        v.x -= p.nx * push
        v.y -= p.ny * push
        v.z -= p.nz * push
      }
    }
    v.x = v.x * spec.scale[0] + v.y * spec.shearX
    v.y = v.y * spec.scale[1]
    v.z = v.z * spec.scale[2] + v.y * spec.shearZ
  }

  const out = new Float32Array(src.count * 3)
  for (let i = 0; i < src.count; i++) {
    const v = unique[indexMap[i]]
    out[i * 3] = v.x
    out[i * 3 + 1] = v.y
    out[i * 3 + 2] = v.z
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(out, 3))
  geometry.computeVertexNormals()
  base.dispose()
  return geometry
}

// Irregular limestone blocks with a narrow broken bevel and a cool face.
// The same convex mesh supplies the water contact slice and the hull footprint.
function limestone(variant: number) {
  const random = randomSequence(305 + variant * 77)
  const [w,h,d] = shapeSpecs[variant].scale
  const rim = [[-.72,-1],[.79,-.94],[1,-.68],[.92,.82],[.55,1],[-.87,.86],[-1,.52],[-.96,-.75]]
  const points = rim.map(([u,v]) => [u * (.84 + .1 * random()) * w, v * (.8 + .14 * random()) * d])
  const positions: number[] = [], colors: number[] = []
  const point = (i: number, r: number, y: number): Point => {
    const [x,z] = points[i % points.length]
    return [x * r + y * .09, y * h + x * .085 - z * .04, z * r]
  }
  const face = (a: Point, b: Point, c: Point, shade: number) => {
    positions.push(...a,...b,...c)
    for (let i = 0; i < 3; i++) colors.push(shade, .24 + .84 * shade, .42 + .65 * shade)
  }
  for (let i = 0; i < points.length; i++) {
    const a = point(i,1,-.91), b = point(i+1,1,-.91)
    const c = point(i,.96,.68), e = point(i+1,.96,.68)
    const u = point(i,.87,.79), v = point(i+1,.87,.79)
    face(a,c,b,.45)
    face(c,e,b,.45)
    face(c,u,e,.79)
    face(u,v,e,.79)
    face(u,[.07,.79*h,0],v,1.04)
    face(a,b,[-.08,-.91*h,0],.38)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.computeVertexNormals()
  return geometry
}

let cachedVariants: BufferGeometry[] | undefined
export function getRockKitGeometries(): readonly BufferGeometry[] {
  cachedVariants ??= [...shapeSpecs.map((_, i) => buildRockVariant(i)), ...shapeSpecs.map((_, i) => limestone(i))]
  return cachedVariants
}

export type RockSink = {
  rock(at: Point, radii: Point, color: number, rotation?: Point, variant?: number): void
}

// Variants 0–5 are rounded stones and 6–11 are cut limestone.
export const limestoneStart = shapeSpecs.length

// Cluster 1 large anchor boulder, 1-2 medium stones and 1-3 small cobbles,
// partly buried and randomly rotated so shorelines never look repetitive.
export function addRockCluster(
  target: RockSink,
  x: number,
  y: number,
  z: number,
  size: number,
  random: () => number,
  palette: readonly number[] = coastalRockPalette,
  low = false,
) {
  const baseVariant = Math.floor(random() * shapeSpecs.length)
  const yaw = random() * Math.PI * 2
  // Main partly-buried boulder.
  target.rock(
    [x, y - size * .22, z],
    [size * (.9 + .25 * random()), size * (.68 + .25 * random()), size * (.88 + .25 * random())],
    palette[Math.floor(random() * palette.length)],
    [(random() - .5) * .42, yaw, (random() - .5) * .42],
    limestoneStart + baseVariant,
  )

  const medCount = low ? 1 : 1 + Math.floor(random() * 2)
  for (let m = 0; m < medCount; m++) {
    const a = yaw + (m ? 2.3 : -.9) + (random() - .5) * .8
    const dist = size * (.72 + .38 * random())
    const ms = size * (.46 + .24 * random())
    target.rock(
      [x + Math.cos(a) * dist, y - ms * .30, z + Math.sin(a) * dist],
      [ms * (.9 + .28 * random()), ms * (.62 + .28 * random()), ms * (.9 + .28 * random())],
      palette[Math.floor(random() * palette.length)],
      [(random() - .5) * .55, random() * Math.PI * 2, (random() - .5) * .55],
      limestoneStart + (baseVariant + 1 + m * 2) % shapeSpecs.length,
    )
  }

  const smallCount = low ? 1 : 1 + Math.floor(random() * 3)
  for (let s = 0; s < smallCount; s++) {
    const a = yaw + 1.1 + s * 1.95 + (random() - .5) * .9
    const dist = size * (.88 + .55 * random())
    const ss = size * (.22 + .16 * random())
    target.rock(
      [x + Math.cos(a) * dist, y - ss * .35, z + Math.sin(a) * dist],
      [ss * (.95 + .3 * random()), ss * (.58 + .28 * random()), ss * (.95 + .3 * random())],
      palette[Math.floor(random() * palette.length)],
      [(random() - .5) * .7, random() * Math.PI * 2, (random() - .5) * .7],
      limestoneStart + (baseVariant + 3 + s) % shapeSpecs.length,
    )
  }
}
