import type { Boundaries } from './collisions'
import { Geometry, randomSequence, type Point } from './geometry'
import { homeCoast, pocket } from './world'
import { coastalPalette } from './coastalPalette'

const segments = homeCoast.outline.length
const angles = Array.from({ length: segments }, (_, i) => i * Math.PI * 2 / segments)

const wet = [0xa48063, 0xad8968, 0xb18d6c]
const sand = [coastalPalette.sand, 0xeac996, 0xeecb99, 0xe3bc86]
const laterite = [0x8d5140, coastalPalette.laterite, 0x99503a, 0xac6147, 0x844938]
const ledge = [0xb47454, 0xad6d50, 0xb87959]
const grass = [0x7b944d, 0x7e954f, 0x82984f, 0x80974e]
const path = [0xcaa878, 0xcead7f, 0xc7a478]
const wetRock = [0x575453, 0x64554c, 0x6c5149, 0x504c46]
const shrubs = [0x345f43, 0x457749, 0x62884b, 0x758f4f]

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
    vertex(1.043 + .012 * beach, -.49)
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

  const bands = [wet, wet, sand, laterite, ledge, wet, laterite, ledge, laterite,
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
      terrain.face(tint, a[k], b[k], b[k + 1], a[k + 1])
    })
    terrain.face(grass[1], a[15], b[15], [x, 2.41, z])
  }

  // Wave-cut rocks sit across the toe. Larger pieces form the two shoulders
  // of the sand pocket, leaving the timber landing and channel clear.
  for (const [start, count] of [[6, 4], [20, 8], [34, 5], [49, 8], [71, 6], [91, 8], [109, 5]]) {
    for (let k = 0; k < count; k++) {
      const i = (start + k) % segments
      const [px, py, pz] = rings[i][3]
      const scale = .35 + random() ** 2 * 1.24
      terrain.rock([px + (random() - .45) * .6, py * .46, pz + (random() - .5) * .7],
        [scale * (1.1 + random() * .55), scale * (.54 + random() * .48), scale],
        laterite[(i + k) % laterite.length], [random() * .58, random() * 6, random() * .52])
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
  // Reuse the existing faceted vegetation along the rim, with gaps at the
  // landing and on the exposed headlands.
  for (const start of [15, 25, 38, 52, 62, 76, 94, 104, 113]) {
    for (let k = 0; k < 5; k++) {
      const [px, y, pz] = rings[(start + k) % segments][11]
      if (px > -13 && pz > -7.8 && pz < 3) continue
      const s = .38 + .72 * random()
      terrain.rock([px, y - .13, pz], [s * 1.4, s * .88, s], shrubs[k % shrubs.length], [.22, k, .27])
    }
  }
}

