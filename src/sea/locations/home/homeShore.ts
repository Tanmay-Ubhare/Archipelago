import type { Boundaries } from '../../navigation/collisions'
import { Geometry, randomSequence, type Point } from '../../terrain/geometry'
import { addRockCluster, coastalRockPalette } from '../../terrain/rockKit'
import { homeCoast, pocket } from '../../world/world'
import { coastalPalette } from '../../rendering/coastalPalette'

const segments = homeCoast.outline.length
const angles = Array.from({ length: segments }, (_, i) => i * Math.PI * 2 / segments)

const wet = [0xefd0a3, 0xf7daad, 0xffe6b0]
const sand = [coastalPalette.sand, 0xffefb3, 0xfff4c4]
const cliffFace = [0xb2ced5, coastalPalette.laterite, 0xb7d4d3]
const ledge = [0xd6e9de, 0xd6efe2, 0xcbe7e0]
const grass = [0x48a460, 0x4eac62, 0x479f55, 0x48a15c]
const path = [0xffefbe, 0xffeabb, 0xffedb8]
const wetRock = [0x5ea6ad, 0x69b5b7, 0x7ac1be, 0x6ab4b7]

export function addHomeShore(terrain: Geometry, bounds: Boundaries) {
  const random = randomSequence(1616)
  const { x, z, outline } = homeCoast
  const rings = outline.map(([px, pz], i): Point[] => {
    const a = angles[i]
    const beach = Math.max(pocket(a, .65, .37), pocket(a, 2.66, .38), .72 * pocket(a, -.54, .25))
    const seam = Math.sin(8 * a + 1) * .05 + Math.sin(19 * a) * .026
    const erosion = Math.sin(13 * a + .9) * .012 + Math.cos(27 * a) * .008
    const cliff = 2.18 + .93 * pocket(a, 2.08, .64) + .47 * pocket(a, -2.12, .58)
    const toe = .974 - .11 * beach
    const step = toe - .042 - .019 * Math.sin(5 * a + .42) * (1 - beach)
    const crown = step - .053 - .016 * Math.sin(7 * a + .72)
    const ring: Point[] = []
    function vertex(r: number, y: number) {
      const xx = x + (px - x) * r, zz = z + (pz - z) * r
      // Lower the ground under the stair treads and their landward shoulders.
      const landingEdge = 1 - Math.min(1, Math.max(0, (Math.abs(zz) - 1.45) / .85))
      const stairHeight = 1.02 + Math.min(1.19, (-8.14 - xx) * .45)
      const cut = xx > -11.34 && xx < -8.14 ? Math.max(0, y - stairHeight) * landingEdge : 0
      ring.push([xx, y - cut, zz])
    }
    function plateau(r: number) {
      const xx = x + (px - x) * r, zz = z + (pz - z) * r
      const ridge = .69 * Math.exp(-(((xx + 28) / 5) ** 2 + ((zz - 4) / 8) ** 2))
      vertex(r, 2.29 + ridge + .06 * Math.sin(xx * .42 + zz * .18))
    }
    vertex(1.043 + .012 * beach, -.85)
    vertex(1, 0)
    vertex(1 - .026 * beach - .009, .13 + seam * .38)
    vertex(toe, .39 + .11 * beach + seam)
    vertex(toe - .013 + erosion, .66 + seam * 2)
    vertex(step + erosion, .89 + seam * 2)
    vertex(step - .014 + erosion, 1.06 + seam * 2.8)
    vertex(step - .024 + erosion * .75, cliff * .69 + seam * 2)
    vertex(crown + .013 + erosion, cliff * .76 + seam * 1.6)
    vertex(crown + erosion * .6, cliff - .18 + seam)
    vertex(crown - .022, cliff + seam)
    vertex(crown - .09, cliff + .05)
    plateau(.58)
    plateau(.39)
    plateau(.21)
    plateau(.075)
    return ring
  })

  const bands = [wet, wet, sand, sand, sand, sand, cliffFace, ledge, cliffFace,
    ledge, grass, grass, grass, grass, grass]
  bounds.shore(rings.map(ring => ring[1]))
  for (let i = 0; i < rings.length; i++) {
    const a = rings[i], b = rings[(i + 1) % rings.length]
    bands.forEach((palette, k) => {
      const xx = (a[k][0] + b[k + 1][0]) / 2
      const zz = (a[k][2] + b[k + 1][2]) / 2
      const walk = k >= 10 && xx > -19 && xx < -11.8 &&
        Math.abs(zz - 3.55 - .17 * (xx + 14)) < .73
      const pick = Math.floor(random() * palette.length)
      let tint = palette[pick]
      if (k >= 10) {
        const variation = .5 + .49 * Math.sin(xx * .63 + Math.cos(zz * .51) * 1.7)
        tint = walk ? path[pick % path.length] : grass[Math.floor(variation * grass.length)]
      } else if (k === 9 && Math.cos(i * .59) + Math.cos(i * .22) > 1.4) {
        tint = grass[0]
      }
      terrain.face(tint, a[k], a[k + 1], b[k + 1], b[k])
    })
    terrain.face(grass[1], b[15], a[15], [x, 2.41, z])
  }

  // Clustered large/medium/small chamfered boulders along the rocky shoulders,
  // leaving the timber landing and sand coves open.
  for (const [start, count] of [[6, 3], [20, 5], [34, 3], [49, 5], [71, 4], [91, 5], [109, 3]]) {
    for (let k = 0; k < count; k++) {
      const i = (start + k * 2) % segments
      const [px, py, pz] = rings[i][3]
      const size = .45 + random() ** 1.6 * .95
      addRockCluster(terrain, px + (random() - .45) * .5, py * .55, pz + (random() - .5) * .5,
        size, random, coastalRockPalette)
    }
  }
  // Submerged outcrops remain below the hull's draft and show through the
  // existing translucent water. Separate clusters keep the sandbank readable.
  for (const start of [5, 13, 21, 41, 54, 77, 100, 113]) {
    for (let k = 0; k < 5; k++) {
      const i = (start + k) % segments
      const [px, pz] = outline[i]
      const r = 1.045 + .105 * random()
      const size = .23 + random() ** 2 * .77
      terrain.rock([x + (px - x) * r, -.71 - .28 * random(), z + (pz - z) * r],
        [size * 1.48, size * .24, size], wetRock[k % wetRock.length], [.05, random() * 6, .07])
    }
  }
  // Faceted rim shrubs are now placed as instanced leaf-card bushes in homeLife.ts.
}

