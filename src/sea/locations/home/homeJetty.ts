import { landing } from './landing'
import { Geometry, randomSequence, type Point } from '../../terrain/geometry'
import { channel } from '../../world/world'
import { homeModule } from './homeModules'
import { coastalPalette } from '../../rendering/coastalPalette'

const timber = 0x694633
const endgrain = 0xaf8057
const rope = 0xbb9d68
const iron = 0x424845
const rust = 0x75543f
const wood = [0xc3845c, 0xc28863, 0xae714e, 0xbd7a51, coastalPalette.timber, 0xcd906c, 0xb3805b]
const masonry = [0x9e5b43, 0x96553f, 0xad664c, 0xa15f4a, 0xb47356]
const deck = .96
export { deck as jettyDeck }

function ropeRun(mesh: Geometry, a: Point, b: Point, sag: number, thickness: number) {
  let last = a
  for (let i = 1; i <= 7; i++) {
    const t = i / 7
    const next: Point = [a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]
    mesh.post(last, next, thickness, rope)
    last = next
  }
}

function coil(mesh: Geometry, x: number, y: number, z: number, size: number) {
  let last: Point = [x + .10 * size, y, z]
  for (let i = 1; i <= 36; i++) {
    const a = i * .61
    const r = (.1 + i * .006) * size
    const next: Point = [x + r * Math.cos(a), y + .007 * Math.sin(a), z + r * Math.sin(a)]
    mesh.post(last, next, .015, rope)
    last = next
  }
  ropeRun(mesh, last, [x - .41 * size, y, z + .18 * size], 0, .015)
}

function crate(mesh: Geometry, x: number, y: number, z: number, size: number, tint: number) {
  mesh.beveledBox([x, y + .21 * size, z], [.72 * size, .42 * size, .56 * size], timber)
  for (let i = 0; i < 3; i++) {
    const h = y + (.08 + .134 * i) * size
    for (const sign of [-1, 1]) {
      mesh.box([x, h, z + sign * .29 * size], [.74 * size, .105 * size, .034 * size], tint)
      mesh.box([x + sign * .366 * size, h, z], [.038 * size, .105 * size, .56 * size], tint)
    }
    mesh.box([x + (i - 1) * .24 * size, y + .427 * size, z], [.226 * size, .024, .59 * size], tint)
  }
  for (const dx of [-.27, .27]) {
    for (const dz of [-.32, .32]) {
      mesh.box([x + dx * size, y + .218 * size, z + dz * size],
        [.066 * size, .438 * size, .043 * size], wood[3])
    }
  }
}

function barrel(mesh: Geometry, x: number, y: number, z: number, size: number, tint: number) {
  const base = .24 * size
  mesh.post([x, y, z], [x, y + .53 * size, z], base, tint)
  mesh.post([x, y + .52 * size, z], [x, y + .54 * size, z], base * .9, endgrain)
  for (const dy of [.11, .44]) {
    mesh.post([x, y + dy * size, z], [x, y + (dy + .035) * size, z], base * 1.024, rust)
  }
}

function fishingGear(mesh: Geometry) {
  crate(mesh, -6.19, deck, -4.45, .92, 0x718477)
  crate(mesh, -6.19, deck + .404, -4.45, .69, wood[1])
  barrel(mesh, -6.22, deck, -3.57, 1.1, 0x59796b)
  barrel(mesh, -6.19, deck, 3.55, .9, wood[4])
  crate(mesh, -6.19, deck, 4.42, .84, wood[3])
  coil(mesh, -4.71, deck + .024, -2.38, 1.07)
  coil(mesh, -6.09, deck + .024, 4.99, .75)
  // Net drying over the crate. Diagonal cords wrap over its front edge.
  const netPoint = (u: number, v: number): Point => [
    -6.38 + .61 * u + .025 * Math.sin(v * 8),
    deck + .38 - .35 * v * v + .025 * Math.sin(u * 7),
    4.18 + .49 * v + .026 * Math.sin(u * 12),
  ]
  for (let side = 0; side <= 5; side++) {
    for (let row = 0; row < 5; row++) {
      const a = netPoint(side / 5, row / 5)
      if (side < 5) mesh.post(a, netPoint((side + 1) / 5, row / 5), .010, 0x41675b)
      mesh.post(a, netPoint(side / 5, (row + 1) / 5), .010, 0x41675b)
    }
  }
  for (let i = 0; i < 5; i++) {
    mesh.rock(netPoint(i / 5, 1), [.047, .04, .047], i % 2 ? 0xd69558 : 0xe5c68b)
  }
  // Open wicker creel, built from a foot, staves and horizontal weaves.
  const basket = [-6.08, 2.65]
  mesh.post([basket[0], deck, basket[1]], [basket[0], deck + .025, basket[1]], .22, wood[3])
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    mesh.post([basket[0] + .207 * Math.cos(a), deck + .01, basket[1] + .207 * Math.sin(a)],
      [basket[0] + .263 * Math.cos(a), deck + .28, basket[1] + .263 * Math.sin(a)], .015, endgrain)
  }
  for (let i = 0; i < 7; i++) {
    const r = .208 + i * .009
    mesh.ring([basket[0], deck + .033 + i * .039, basket[1]], [r, r, .105],
      i % 2 ? 0xc9995e : endgrain, [Math.PI / 2, 0, 0])
  }
  // Old anchor laid flat on the dry landing, east of the foundation.
  mesh.post([-11.63, 2.48, .91], [-11.63, 2.48, .23], .04, rust)
  mesh.post([-11.88, 2.48, .81], [-11.38, 2.48, .81], .032, rust)
  for (const sign of [-1, 1]) {
    mesh.post([-11.63, 2.48, .23], [-11.63 + sign * .27, 2.49, .37], .037, rust)
    mesh.beveledBox([-11.63 + sign * .24, 2.49, .41], [.13, .07, .16], rust, [0, -.43 * sign, 0])
  }
  mesh.ring([-11.63, 2.49, .96], [.077, .077, .094], rust, [Math.PI / 2, 0, 0])
}

export function addHomeJetty(mesh: Geometry) {
  const { edge, length, width } = channel.jetty
  const middle = edge - width / 2
  const inner = edge - width + .204, outer = edge - .181
  const random = randomSequence(27316)
  for (let i = 0; i < 42; i++) {
    const spacing = length / 42
    const z = -length / 2 + (i + .5) * spacing
    const inset = random() * .10
    const h = .151 + random() * .018
    const gap = .012 + random() * .012
    const shade = wood[Math.floor(random() * wood.length)]
    if (i >= 35) continue
    mesh.beveledBox([middle + inset / 2, deck - h / 2, z],
      [width - inset, h, spacing - gap], shade)
    for (const x of [inner, outer]) {
      mesh.box([x, deck + .001, z - .022], [.025, .006, .025], 0x655145)
    }
    if (i % 3 !== 0) {
      const x = middle + (random() - .5) * 1.35
      mesh.box([x, deck + .0008, z + .041], [.17 + .52 * random(), .003, .014], 0xa07e5f)
    }
  }
  mesh.beveledBox([middle,.771,length/2-1],[width-.19,.064,1.93],timber)
  for (const x of [inner, outer]) {
    mesh.beveledBox([x, .67, 0], [.25, .26, length], timber)
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * 1.91
      const cap = i % 3 === 0 ? 1.41 : 1.26
      mesh.post([x, -2.35, z], [x, cap, z], .169, timber)
      const tip=i===6
      mesh.post([x, cap, z], [x, cap + (tip?.045:.024), z], .161, tip?0xb89053:endgrain)
      mesh.post([x, -.35, z], [x, .19, z], .176, 0x5e4938)
      if (i % 2 === 0 || x === inner) {
        for (let wrap = 0; wrap < 3; wrap++) {
          const y = cap - .13 + .024 * wrap
          mesh.ring([x, y, z], [.168, .168, .13], rope, [Math.PI / 2, 0, 0])
        }
      }
      if (x === inner && (i === 1 || i === 5)) {
        ropeRun(mesh, [x, cap - .1, z], [x, 1.31, z + 1.91], .20, .018)
      }
      if (x === outer && i > 0) {
        mesh.beveledBox([middle, .54, z], [width - .17, .20, .25], timber)
        mesh.post([outer, -.42, z], [inner, .57, z], .078, timber)
        if (i % 2 === 0) {
          mesh.post([x, -.40, z - 1.91], [x, .63, z], .076, wood[4])
        }
      }
      if (x === outer && i % 2 === 1) {
        const tyreX = edge - .10
        mesh.ring([tyreX, .54, z + .18], [.255, .255, .72], 0x323633, [0, Math.PI / 2, .12])
        mesh.ring([tyreX - .038, .54, z + .18], [.225, .225, .65], 0x3c413d, [0, Math.PI / 2, .12])
        ropeRun(mesh, [x, cap - .11, z], [tyreX, .77, z + .18], .045, .016)
        mesh.beveledBox([x - .23, deck + .024, z + .42], [.24, .045, .29], iron)
        for (const dz of [.33, .51]) {
          mesh.post([x - .23, deck + .04, z + dz], [x - .23, deck + .14, z + dz], .036, iron)
        }
        mesh.box([x - .23, deck + .14, z + .42], [.084, .044, .33], iron)
      }
    }
  }

  // Cross landing bears on a short trestle before the stone staircase.
  for (const z of [-1.05, 1.05]) {
    mesh.beveledBox([-7.43, .68, z], [1.64, .27, .24], timber)
    mesh.post([-7.82, -1.18, z], [-7.82, .68, z], .17, timber)
  }
  for (let i = 0; i < 5; i++) {
    mesh.beveledBox([edge - width - .15 - i * .3, .876, 0], [.287, .168, 2.57], wood[(i * 2) % wood.length])
  }
  for (let i = 0; i < 7; i++) {
    const top = 1.13 + i * .19
    const x = -8.36 - .41 * i
    mesh.box([x, top - 1.2, 0], [.42, 2.4, 2.79], masonry[i % masonry.length])
    for (let j = -1; j <= 1; j++) {
      mesh.beveledBox([x, top, j * .949], [.448, .09, .938], masonry[(i + j + 3) % masonry.length])
    }
  }
  mesh.box([-11.82, 1.28, -1.6], [1.6, 2.02, 6.10], 0x80503d)
  for (let row = 0; row < 4; row++) {
    const y = .97 + row * .37
    for (let k = 0; k < 11; k++) {
      const z = -4.32 + k * .535 + (row % 2) * .13
      if (z > 1.2) continue
      mesh.beveledBox([-11.065, y, z], [.14, .346, .52], masonry[(row + k * 2) % masonry.length])
    }
  }
  for (let i = 0; i < 12; i++) {
    mesh.beveledBox([-11.82, 2.36, 1.18 - i * .51], [1.64, .14, .495], masonry[(i + 1) % masonry.length])
  }
  // Timber barrier along the upper landing, leaving the top tread open.
  for (const z of [-4.4, -3.26, -2.12, -1.52]) {
    mesh.beveledBox([-11.23, 2.78, z], [.13, .72, .13], wood[4])
  }
  for (const y of [2.67, 2.96]) mesh.beveledBox([-11.23, y, -2.96], [.095, .15, 3], wood[2])
  landing(mesh)
  fishingGear(mesh)
}

export function homeDockCorner() {
  const {edge,width,length}=channel.jetty
  const span=length/6
  return homeModule('planks',[{
    at:[edge-width/2,deck-.157,length/2-span/2], size:[span-.014,.157,width-.045], yaw:Math.PI/2,
  }])
}

