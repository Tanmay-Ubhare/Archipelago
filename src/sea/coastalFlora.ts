import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group,
  InstancedMesh, Matrix4, MeshDepthMaterial, MeshStandardMaterial,
  Quaternion, Vector3,
} from 'three'
import { coastWind } from './coastWind'
import { randomSequence } from './geometry'
import type { WindUniform } from './foliage'

export type CoastalSpecies =
  | 'almond'
  | 'casuarina'
  | 'pandanus'
  | 'palm'
  | 'palmYoung'
  | 'palmLeaning'
  | 'palmTwin'
  | 'palmWindswept'
  | 'palmTriple'
  | 'palmCluster'
  | 'mangrove'
  | 'mangroveYoung'
  | 'cattail'
  | 'waterGrass'
  | 'duneGrass'
  | 'dryGrass'
  | 'spinifex'
  | 'beachCreeper'
  | 'succulent'
  | 'driftwood'
  | 'seaGrape'
  | 'hibiscus'
  | 'bougainvillea'
  | 'agave'
  | 'spiderLily'
  | 'coastalScrub'
  | 'fern'

type MeshData = {
  positions: number[]
  colors: number[]
  sways: number[]
  indices: number[]
}

function emptyData(): MeshData {
  return { positions: [], colors: [], sways: [], indices: [] }
}

const tmpColor = new Color()
const vTan = new Vector3()
const vNorm = new Vector3()
const vBin = new Vector3()
const vRef = new Vector3()

function pushTri(out: MeshData, a: readonly [number, number, number], b: readonly [number, number, number],
    c: readonly [number, number, number], hex: number, swayA: number, swayB = swayA, swayC = swayA) {
  const base = out.positions.length / 3
  tmpColor.setHex(hex)
  for (const [p, s] of [[a, swayA], [b, swayB], [c, swayC]] as const) {
    out.positions.push(p[0], p[1], p[2])
    out.colors.push(tmpColor.r, tmpColor.g, tmpColor.b)
    out.sways.push(s)
  }
  out.indices.push(base, base + 1, base + 2)
}

function pushQuad(out: MeshData, a: readonly [number, number, number], b: readonly [number, number, number],
    c: readonly [number, number, number], d: readonly [number, number, number], hex: number,
    sa: number, sb = sa, sc = sb, sd = sa) {
  const base = out.positions.length / 3
  tmpColor.setHex(hex)
  for (const [p, s] of [[a, sa], [b, sb], [c, sc], [d, sd]] as const) {
    out.positions.push(p[0], p[1], p[2])
    out.colors.push(tmpColor.r, tmpColor.g, tmpColor.b)
    out.sways.push(s)
  }
  out.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
}

function pushTube(
  out: MeshData,
  points: readonly Vector3[],
  radii: readonly number[],
  sides: number,
  colors: readonly number[],
  swayStart: number,
  swayEnd: number,
  flare = 0,
  capTop = true,
) {
  const base = out.positions.length / 3
  const stride = sides + 1
  for (let i = 0; i < points.length; i++) {
    const t = i / (points.length - 1)
    if (i === 0) vTan.subVectors(points[1], points[0]).normalize()
    else if (i === points.length - 1) vTan.subVectors(points[i], points[i - 1]).normalize()
    else vTan.subVectors(points[i + 1], points[i - 1]).normalize()
    vRef.set(Math.abs(vTan.z) > .9 ? 1 : 0, 0, Math.abs(vTan.z) > .9 ? 0 : 1)
    vNorm.crossVectors(vTan, vRef).normalize()
    vBin.crossVectors(vTan, vNorm).normalize()
    const cHex = colors[Math.min(colors.length - 1, Math.floor(t * colors.length))]
    tmpColor.setHex(cHex)
    const sw = swayStart + (swayEnd - swayStart) * t * t
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2
      const rootBoost = flare > 0 && t < .28 ? 1 + flare * Math.cos(5 * a) * (1 - t / .28) : 1
      const r = radii[i] * rootBoost
      const ca = Math.cos(a), sa = Math.sin(a)
      out.positions.push(
        points[i].x + (vNorm.x * ca + vBin.x * sa) * r,
        points[i].y + (vNorm.y * ca + vBin.y * sa) * r,
        points[i].z + (vNorm.z * ca + vBin.z * sa) * r,
      )
      out.colors.push(tmpColor.r, tmpColor.g, tmpColor.b)
      out.sways.push(sw)
    }
  }
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = base + i * stride + j
      out.indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)
    }
  }
  if (capTop) {
    const topCenter = out.positions.length / 3
    const last = points[points.length - 1]
    tmpColor.setHex(colors[colors.length - 1])
    out.positions.push(last.x, last.y, last.z)
    out.colors.push(tmpColor.r, tmpColor.g, tmpColor.b)
    out.sways.push(swayEnd)
    const ringStart = base + (points.length - 1) * stride
    for (let j = 0; j < sides; j++) out.indices.push(ringStart + j, topCenter, ringStart + j + 1)
  }
}

function pushPrism(out: MeshData, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number,
    hex: number, sway: number, rotY = 0, sides = 6) {
  const c = Math.cos(rotY), s = Math.sin(rotY)
  const pt = (lx: number, ly: number, lz: number): [number, number, number] => [
    cx + lx * c - lz * s, cy + ly, cz + lx * s + lz * c,
  ]
  const top = pt(0, ry, 0), bot = pt(0, -ry, 0)
  const upper: [number, number, number][] = []
  const lower: [number, number, number][] = []
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2
    upper.push(pt(Math.cos(a) * rx * .84, ry * .38, Math.sin(a) * rz * .84))
    lower.push(pt(Math.cos(a + .22) * rx, -ry * .28, Math.sin(a + .22) * rz))
  }
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides
    pushTri(out, top, upper[i], upper[n], hex, sway)
    pushQuad(out, upper[i], lower[i], lower[n], upper[n], hex, sway)
    pushTri(out, bot, lower[n], lower[i], hex, sway)
  }
}

function pushFoldedLeaf(out: MeshData, cx: number, cy: number, cz: number, yaw: number, pitch: number,
    roll: number, width: number, length: number, leftHex: number, rightHex: number, sway: number) {
  const cY = Math.cos(yaw), sY = Math.sin(yaw)
  const cP = Math.cos(pitch), sP = Math.sin(pitch)
  const cR = Math.cos(roll), sR = Math.sin(roll)
  const xf = (lx: number, ly: number, lz: number): [number, number, number] => {
    const x1 = lx * cR - lz * sR, z1 = lx * sR + lz * cR
    const y2 = ly * cP - z1 * sP, z2 = ly * sP + z1 * cP
    return [cx + x1 * cY - z2 * sY, cy + y2, cz + x1 * sY + z2 * cY]
  }
  const stem = xf(0, 0, 0)
  const midRib = xf(0, length * .48, -.032 * length)
  const tip = xf(0, length, .02 * length)
  const left = xf(-width, length * .42, .04 * width)
  const right = xf(width, length * .42, .04 * width)
  pushTri(out, stem, left, midRib, leftHex, sway * .7, sway, sway)
  pushTri(out, midRib, left, tip, leftHex, sway)
  pushTri(out, stem, midRib, right, rightHex, sway * .7, sway, sway)
  pushTri(out, midRib, tip, right, rightHex, sway)
}

function pushLeafCluster(out: MeshData, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number,
    darkHex: number, midHex: number, lightHex: number, accentHex: number, sway: number, seed: number, leafCount = 26) {
  const rand = randomSequence(Math.round(Math.abs(cx * 41 + cy * 67 + cz * 83)) + seed)
  for (let i = 0; i < leafCount; i++) {
    const u = i / leafCount
    const a = i * 2.39996 + seed * .8
    const rFrac = .22 + .78 * Math.sqrt(u)
    const lx = cx + Math.cos(a) * rx * rFrac
    const lz = cz + Math.sin(a) * rz * rFrac
    const archY = Math.cos(rFrac * Math.PI * .45) * ry
    const ly = cy + archY - .22 * ry + (rand() - .5) * .12
    const pitch = .42 + rFrac * .82 + (rand() - .5) * .28
    const w = .10 + rx * .09 * (.8 + rand() * .35)
    const l = .22 + rx * .18 * (.8 + rand() * .35)
    const topBias = archY / Math.max(.1, ry)
    const leftH = topBias < .35 ? darkHex : midHex
    const rightH = topBias > .66 && rand() > .42 ? accentHex : topBias > .45 ? lightHex : midHex
    pushFoldedLeaf(out, lx, ly, lz, -a + Math.PI * .5 + (rand() - .5) * .45, pitch, (rand() - .5) * .6,
      w, l, leftH, rightH, sway)
  }
}

function pushCurvedBlade(out: MeshData, ox: number, oy: number, oz: number, angle: number,
    reach: number, archY: number, tipY: number, width: number, baseHex: number, tipHex: number,
    swayBase: number, swayTip: number, thick = false) {
  const dx = Math.cos(angle), dz = Math.sin(angle)
  const px = -dz, pz = dx
  const ridge = Math.max(.025, width * .32)
  const p0: [number, number, number] = [ox, oy, oz]
  const p1L: [number, number, number] = [ox + dx * reach * .38 - px * width, oy + archY * .78, oz + dz * reach * .38 - pz * width]
  const p1R: [number, number, number] = [ox + dx * reach * .38 + px * width, oy + archY * .78, oz + dz * reach * .38 + pz * width]
  const p1C: [number, number, number] = [ox + dx * reach * .38, oy + archY * .78 + ridge, oz + dz * reach * .38]
  const p2L: [number, number, number] = [ox + dx * reach * .72 - px * width * .62, oy + (archY + tipY) * .54, oz + dz * reach * .72 - pz * width * .62]
  const p2R: [number, number, number] = [ox + dx * reach * .72 + px * width * .62, oy + (archY + tipY) * .54, oz + dz * reach * .72 + pz * width * .62]
  const p2C: [number, number, number] = [ox + dx * reach * .72, oy + (archY + tipY) * .54 + ridge * .7, oz + dz * reach * .72]
  const tip: [number, number, number] = [ox + dx * reach, oy + tipY, oz + dz * reach]
  const sw1 = (swayBase + swayTip) * .4, sw2 = (swayBase + swayTip) * .75

  pushTri(out, p0, p1L, p1C, baseHex, swayBase, sw1, sw1)
  pushTri(out, p0, p1C, p1R, baseHex, swayBase, sw1, sw1)
  pushQuad(out, p1L, p2L, p2C, p1C, baseHex, sw1, sw2, sw2, sw1)
  pushQuad(out, p1C, p2C, p2R, p1R, tipHex, sw1, sw2, sw2, sw1)
  pushTri(out, p2L, tip, p2C, tipHex, sw2, swayTip, sw2)
  pushTri(out, p2C, tip, p2R, tipHex, sw2, swayTip, sw2)
  if (thick) {
    const bot: [number, number, number] = [ox, oy - ridge * .6, oz]
    pushTri(out, bot, p1C, p1L, baseHex, swayBase)
    pushTri(out, bot, p1R, p1C, baseHex, swayBase)
  }
}

function pushPinnateFrond(out: MeshData, ox: number, oy: number, oz: number, yaw: number,
    reach: number, archY: number, droopY: number, leaflets: number, pinnaWidth: number,
    baseHex: number, midHex: number, tipHex: number, swayBase: number, swayTip: number, notchGap = .08) {
  const dx = Math.cos(yaw), dz = Math.sin(yaw)
  const px = -dz, pz = dx
  const spineAt = (t: number): [number, number, number] => [
    ox + dx * reach * t,
    oy + archY * Math.sin(t * Math.PI * .72) - droopY * t * t,
    oz + dz * reach * t,
  ]
  for (let i = 0; i < leaflets; i++) {
    const t0 = i / leaflets
    const t1 = (i + .88 - notchGap) / leaflets
    const profile = Math.sin((.12 + .85 * t0) * Math.PI)
    const w = pinnaWidth * (.38 + .85 * profile)
    const c0 = spineAt(t0)
    const c1 = spineAt(t1)
    const cMid = spineAt((t0 + t1) * .5)
    const sw0 = swayBase + (swayTip - swayBase) * t0
    const sw1 = swayBase + (swayTip - swayBase) * t1
    const hex = t0 < .3 ? baseHex : t0 < .7 ? midHex : tipHex
    const droopSide = .16 * w * (1 + t0)
    for (const side of [-1, 1]) {
      const outer: [number, number, number] = [
        c1[0] + px * side * w + dx * reach * .045,
        c1[1] - droopSide,
        c1[2] + pz * side * w + dz * reach * .045,
      ]
      const inner: [number, number, number] = [
        c0[0] + px * side * w * .55,
        c0[1] - droopSide * .5,
        c0[2] + pz * side * w * .55,
      ]
      pushTri(out, c0, inner, outer, hex, sw0, sw0, sw1)
      pushTri(out, c0, outer, cMid, hex, sw0, sw1, sw1)
    }
    if (i > 0) {
      const prev = spineAt((i - .15) / leaflets)
      pushQuad(out, [prev[0], prev[1] + .018, prev[2]], [c0[0], c0[1] + .018, c0[2]],
        [c1[0], c1[1] + .01, c1[2]], [c0[0], c0[1] - .015, c0[2]], baseHex, sw0)
    }
  }
}

function pushPetaledCup(out: MeshData, cx: number, cy: number, cz: number, radius: number, depth: number,
    yaw: number, tilt: number, petalHex: number, rimHex: number, throatHex: number, petals: number, sway: number, stamen = false) {
  const cT = Math.cos(tilt), sT = Math.sin(tilt)
  const cY = Math.cos(yaw), sY = Math.sin(yaw)
  const xf = (lx: number, ly: number, lz: number): [number, number, number] => {
    const y1 = ly * cT - lz * sT, z1 = ly * sT + lz * cT
    return [cx + lx * cY - z1 * sY, cy + y1, cz + lx * sY + z1 * cY]
  }
  const hub = xf(0, 0, 0)
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * Math.PI * 2
    const aMid = ((i + .5) / petals) * Math.PI * 2
    const a1 = ((i + 1) / petals) * Math.PI * 2
    const pInner0 = xf(Math.cos(a0) * radius * .32, depth * .35, Math.sin(a0) * radius * .32)
    const pInner1 = xf(Math.cos(a1) * radius * .32, depth * .35, Math.sin(a1) * radius * .32)
    const pOuterL = xf(Math.cos(a0 + .12) * radius * .92, depth, Math.sin(a0 + .12) * radius * .92)
    const pOuterTip = xf(Math.cos(aMid) * radius * 1.08, depth * .92, Math.sin(aMid) * radius * 1.08)
    const pOuterR = xf(Math.cos(a1 - .12) * radius * .92, depth, Math.sin(a1 - .12) * radius * .92)
    pushTri(out, hub, pInner0, pInner1, throatHex, sway)
    pushTri(out, pInner0, pOuterL, pOuterTip, petalHex, sway)
    pushTri(out, pInner0, pOuterTip, pInner1, rimHex, sway)
    pushTri(out, pInner1, pOuterTip, pOuterR, rimHex, sway)
  }
  if (stamen) {
    const tip = xf(0, depth * 1.45, 0)
    pushTri(out, hub, xf(.018, depth * .4, 0), tip, 0xf7d259, sway)
    pushTri(out, hub, tip, xf(-.018, depth * .4, 0), 0xf7d259, sway)
  }
}

// ─── High-Detail Species Builders Matching /reference img ────────────────────

function buildAlmond(): MeshData {
  const out = emptyData()
  const bark = [0x68432d, 0x7e5337, 0x8d6142]
  pushTube(out, [
    new Vector3(0, -.25, 0), new Vector3(.05, .65, .02), new Vector3(.08, 1.65, -.04),
    new Vector3(.01, 2.75, .03), new Vector3(-.04, 3.85, .04),
  ], [.30, .20, .155, .12, .07], 6, bark, 0, .05, .42)

  const boughs = [
    [1.85, .25, 1.55, .45],
    [2.15, 1.85, 1.65, .40],
    [2.45, 3.45, 1.60, .35],
    [2.85, 5.05, 1.45, .30],
    [3.35, 1.05, 1.15, .42],
  ] as const
  const tiers: [number, number, number, number, number, number][] = []
  boughs.forEach(([y, yaw, len, lift], idx) => {
    const dx = Math.cos(yaw), dz = Math.sin(yaw)
    const mid = new Vector3(dx * len * .55, y + lift * .62, dz * len * .55)
    const end = new Vector3(dx * len, y + lift, dz * len)
    pushTube(out, [new Vector3(0, y, 0), mid, end], [.095, .062, .035], 5, bark, .03, .10)
    const sideA = yaw + (idx % 2 ? .65 : -.65)
    const sub = new Vector3(mid.x + Math.cos(sideA) * len * .48, mid.y + .34, mid.z + Math.sin(sideA) * len * .48)
    pushTube(out, [mid, sub], [.05, .028], 4, bark, .06, .11)
    tiers.push([end.x, end.y + .14, end.z, 1.18, .44, idx * 17])
    tiers.push([sub.x, sub.y + .16, sub.z, .92, .38, idx * 29 + 5])
  })
  tiers.push([0, 4.18, 0, 1.42, .52, 99])
  tiers.push([.32, 3.72, -.28, 1.10, .42, 127])

  const accents = [0xd6632a, 0xe38b34, 0xc95226, 0x9aa438]
  tiers.forEach(([x, y, z, rx, ry, seed], i) => {
    pushLeafCluster(out, x, y, z, rx, ry, rx * .92,
      0x586e2b, 0x7a9337, 0x9fb03f, accents[i % accents.length], .20 + y * .03, seed, 28)
  })
  return out
}

function buildCasuarina(): MeshData {
  const out = emptyData()
  const bark = [0x755039, 0x8c6348, 0x9e7454]
  pushTube(out, [
    new Vector3(0, -.25, 0), new Vector3(.10, .95, -.05), new Vector3(-.06, 2.35, .08),
    new Vector3(.14, 3.85, .10), new Vector3(.05, 5.25, .02),
  ], [.22, .14, .10, .065, .03], 5, bark, 0, .09, .30)

  const boughs = [
    [2.1, .3, 1.45, 3.5], [2.5, 1.75, 1.65, 4.0], [2.9, 3.1, 1.55, 4.4],
    [3.4, 4.4, 1.40, 4.9], [3.9, 5.6, 1.25, 5.4], [4.5, 1.2, 1.05, 5.8], [4.8, 3.8, .92, 6.0],
  ] as const
  const needles = [0x617b37, 0x779042, 0x8da452, 0x9eb260]
  boughs.forEach(([y, yaw, r, tipY], idx) => {
    const dx = Math.cos(yaw), dz = Math.sin(yaw)
    const p0 = new Vector3(0, y, 0)
    const p1 = new Vector3(dx * r * .56, (y + tipY) * .54, dz * r * .56)
    const p2 = new Vector3(dx * r, tipY, dz * r)
    pushTube(out, [p0, p1, p2], [.06, .038, .018], 4, bark, .04, .14)
    for (let k = 0; k < 10; k++) {
      const f = .38 + .62 * (k / 9)
      const a = yaw + (k - 4.5) * .45
      const ox = p2.x * f + Math.cos(a) * (.18 + (k % 3) * .14)
      const oz = p2.z * f + Math.sin(a) * (.18 + (k % 3) * .14)
      const oy = p1.y + (p2.y - p1.y) * f - (k % 2) * .14
      const drop = .82 + (k % 4) * .28
      const sw = .24 + oy * .04
      for (let s = 0; s < 3; s++) {
        const sa = a + s * 2.1
        const sx = Math.cos(sa) * .09, sz = Math.sin(sa) * .09
        pushTri(out, [ox, oy + .08, oz], [ox + sx - .04, oy - drop, oz + sz + .04],
          [ox + sx + .04, oy - drop * .92, oz + sz - .04], needles[(idx + k + s) % needles.length], sw * .3, sw, sw)
      }
    }
  })
  return out
}

function buildPandanus(): MeshData {
  const out = emptyData()
  const bark = [0x7e583d, 0x946b4b, 0xa87d59]
  for (let i = 0; i < 10; i++) {
    const a = i * (Math.PI * 2 / 10) + (i % 2) * .16
    const reach = .72 + (i % 3) * .18
    const startY = .78 + (i % 2) * .32
    const midPt = new Vector3(Math.cos(a) * reach * .58, startY * .52, Math.sin(a) * reach * .58)
    pushTube(out, [
      new Vector3(Math.cos(a) * .10, startY, Math.sin(a) * .10),
      midPt,
      new Vector3(Math.cos(a) * reach, -.28, Math.sin(a) * reach),
    ], [.05, .04, .03], 4, bark, 0, .02)
    if (i % 2 === 0) {
      const a2 = a + .28
      pushTube(out, [midPt, new Vector3(Math.cos(a2) * reach * 1.15, -.28, Math.sin(a2) * reach * 1.15)],
        [.035, .025], 4, bark, 0, .01)
    }
  }
  pushTube(out, [new Vector3(0, .70, 0), new Vector3(.09, 1.45, -.05), new Vector3(-.05, 2.25, .06)],
    [.145, .11, .085], 5, bark, 0, .05)

  const heads = [
    [-.72, 2.95, .58, .3], [.78, 3.15, .42, 1.6], [.28, 3.55, -.74, 3.1],
    [-.42, 3.85, -.38, 4.4], [.05, 4.15, .15, 5.5],
  ] as const
  const sword = [0x608234, 0x7a9c40, 0x92af4d]
  heads.forEach(([hx, hy, hz, yaw], idx) => {
    pushTube(out, [
      new Vector3(-.02, 2.15, .04),
      new Vector3(hx * .55, (2.15 + hy) * .52, hz * .55),
      new Vector3(hx, hy, hz),
    ], [.075, .055, .042], 5, bark, .04, .11)
    for (let i = 0; i < 20; i++) {
      const a = yaw + i * 2.39996
      const tier = i % 3
      const reach = .65 + tier * .22
      const arch = .45 + (2 - tier) * .36
      const tipY = -.28 + (2 - tier) * .42
      pushCurvedBlade(out, hx, hy + .04, hz, a, reach, arch, tipY, .055,
        sword[i % 3], sword[(i + 1) % 3], .16, .34)
    }
    pushPrism(out, hx * .94, hy - .28, hz * .94, .18, .24, .18, idx % 2 ? 0xe45c1c : 0xf27d24, .20, yaw, 7)
  })
  return out
}

function buildPalmVariant(variant: 'tall' | 'young' | 'leaning' | 'twin' | 'windswept' | 'triple'): MeshData {
  const out = emptyData()
  const barkTop = 0xb5794d
  const barkMid = 0x9c623b
  const barkBot = 0x734429

  const addSegmentedTrunk = (points: readonly Vector3[], radii: readonly number[]) => {
    const sides = 7
    const upRef = new Vector3(0, 0, 1)
    const tang = new Vector3(), nrm = new Vector3(), bin = new Vector3()

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i], p1 = points[i + 1]
      const t = i / (points.length - 1)
      tang.subVectors(p1, p0).normalize()
      upRef.set(Math.abs(tang.z) > .9 ? 1 : 0, 0, Math.abs(tang.z) > .9 ? 0 : 1)
      nrm.crossVectors(tang, upRef).normalize()
      bin.crossVectors(tang, nrm).normalize()

      const rBot = i === 0 ? radii[0] * 1.15 : radii[i] * .76
      const rTop = radii[i + 1] * 1.12
      const sw0 = t * .09
      const sw1 = ((i + 1) / (points.length - 1)) * .09

      const ringBot: [number, number, number][] = []
      const ringTop: [number, number, number][] = []
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2 + (i % 2) * .08
        const ca = Math.cos(a), sa = Math.sin(a)
        ringBot.push([
          p0.x + (nrm.x * ca + bin.x * sa) * rBot,
          p0.y + (nrm.y * ca + bin.y * sa) * rBot,
          p0.z + (nrm.z * ca + bin.z * sa) * rBot,
        ])
        ringTop.push([
          p1.x + (nrm.x * ca + bin.x * sa) * rTop,
          p1.y + (nrm.y * ca + bin.y * sa) * rTop,
          p1.z + (nrm.z * ca + bin.z * sa) * rTop,
        ])
      }
      const cTop = i % 2 ? barkMid : barkTop
      const capPt: [number, number, number] = [p1.x, p1.y, p1.z]
      for (let j = 0; j < sides; j++) {
        const n = (j + 1) % sides
        pushQuad(out, ringBot[j], ringBot[n], ringTop[n], ringTop[j], cTop, sw0, sw0, sw1, sw1)
        pushTri(out, ringTop[j], ringTop[n], capPt, barkBot, sw1)
      }
    }
  }

  const addSculptedFrond = (
    ox: number, oy: number, oz: number,
    yaw: number, length: number, archHeight: number, tipDrop: number,
    halfWidth: number, rollTilt = 0, windPush = 0,
  ) => {
    const dx = Math.cos(yaw), dz = Math.sin(yaw)
    const px = -dz, pz = dx

    const segs = 9
    const widths = [.04, .22, .72, .96, 1.0, .92, .78, .60, .34, 0] as const
    const notchAtLeft = new Set([4, 7])
    const notchAtRight = new Set([3, 6, 8])

    const ptSpine = (k: number): [number, number, number] => {
      const t = k / segs
      const arch = Math.sin(t * Math.PI * .76) * archHeight - Math.pow(t, 1.95) * tipDrop
      const push = t * t * windPush
      return [
        ox + dx * length * t + push,
        oy + arch,
        oz + dz * length * t,
      ]
    }

    const wingPt = (k: number, side: -1 | 1, notched = false): [number, number, number] => {
      const t = k / segs
      const s = ptSpine(k)
      const wScale = widths[k] * (notched ? .58 : 1)
      const w = halfWidth * wScale
      const foldDroop = w * (.26 + .24 * t) + side * w * rollTilt
      const forwardSweep = length * .035 * Math.sin(t * Math.PI)
      return [
        s[0] + px * side * w + dx * forwardSweep,
        s[1] - foldDroop,
        s[2] + pz * side * w + dz * forwardSweep,
      ]
    }

    const leftLight = 0xb8bd58
    const leftTip = 0xc6ca64
    const rightShade = 0x819444
    const rightBase = 0x6f833a
    const stemBase = 0x73853c

    for (let k = 0; k < segs; k++) {
      const t0 = k / segs, t1 = (k + 1) / segs
      const sw0 = .08 + t0 * .34
      const sw1 = .08 + t1 * .34
      const s0 = ptSpine(k), s1 = ptSpine(k + 1)
      const s0Up: [number, number, number] = [s0[0], s0[1] + .018, s0[2]]
      const s1Up: [number, number, number] = [s1[0], s1[1] + .018, s1[2]]

      const l0 = wingPt(k, -1, false)
      const l1 = wingPt(k + 1, -1, false)
      const r0 = wingPt(k, 1, false)
      const r1 = wingPt(k + 1, 1, false)

      const lCol = k === 0 ? stemBase : k >= 4 ? leftTip : leftLight
      const rCol = k <= 1 ? rightBase : rightShade

      if (k === segs - 1) {
        pushTri(out, s0Up, l0, s1Up, lCol, sw0, sw0, sw1)
        pushTri(out, s0Up, s1Up, r0, rCol, sw0, sw1, sw0)
      } else {
        if (notchAtLeft.has(k + 1)) {
          const notchPt = wingPt(k + 1, -1, true)
          pushTri(out, s0Up, l0, notchPt, lCol, sw0, sw0, sw1)
          pushTri(out, s0Up, notchPt, s1Up, lCol, sw0, sw1, sw1)
        } else {
          pushQuad(out, s0Up, l0, l1, s1Up, lCol, sw0, sw0, sw1, sw1)
        }

        if (notchAtRight.has(k + 1)) {
          const notchPt = wingPt(k + 1, 1, true)
          pushTri(out, s0Up, notchPt, r0, rCol, sw0, sw1, sw0)
          pushTri(out, s0Up, s1Up, notchPt, rCol, sw0, sw1, sw1)
        } else {
          pushQuad(out, s0Up, s1Up, r1, r0, rCol, sw0, sw1, sw1, sw0)
        }
      }
    }
  }

  const addSinglePalm = (
    ox: number, oz: number, height: number,
    curveX: number, curveZ: number, midShiftX: number, midShiftZ: number,
    rBase: number, rTop: number, segs: number, phase: number, windswept = false,
  ) => {
    const pts: Vector3[] = []
    const rads: number[] = []
    for (let i = 0; i <= segs; i++) {
      const t = i / segs
      const bend = t * t
      const midBulge = Math.sin(t * Math.PI)
      pts.push(new Vector3(
        ox + curveX * bend + midShiftX * midBulge,
        -.24 + height * t,
        oz + curveZ * bend + midShiftZ * midBulge,
      ))
      rads.push(rBase + (rTop - rBase) * Math.pow(t, .82))
    }
    addSegmentedTrunk(pts, rads)

    const crown = pts[pts.length - 1]
    const cx = crown.x, cy = crown.y, cz = crown.z
    const frondScale = Math.max(.72, Math.min(1.05, height / 4.8))

    const cocoCount = height < 3.0 ? 4 : 6
    for (let c = 0; c < cocoCount; c++) {
      const a = phase + c * (Math.PI * 2 / cocoCount) + .2
      const r = .17 * frondScale
      const cyOff = -.16 - (c % 2) * .09
      pushPrism(out, cx + Math.cos(a) * r, cy + cyOff, cz + Math.sin(a) * r,
        .125 * frondScale, .145 * frondScale, .125 * frondScale, c % 2 ? 0x7b4828 : 0x8f5632, .12, a, 7)
    }
    for (let d = 0; d < 2; d++) {
      const a = phase + d * 2.4 + .8
      const dx = Math.cos(a) * .18, dz = Math.sin(a) * .18
      pushTube(out, [
        new Vector3(cx + dx * .5, cy - .12, cz + dz * .5),
        new Vector3(cx + dx * 1.4, cy - .55, cz + dz * 1.4),
        new Vector3(cx + dx * 1.1, cy - .98, cz + dz * 1.1),
      ], [.018, .012, .006], 4, [0x7e462a], .12, .28)
    }

    const tiers = windswept
      ? [
          { count: 5, len: 1.75, arch: .58, drop: .55, w: .36, tilt: -.12, wind: .95, yOff: .14 },
          { count: 6, len: 2.05, arch: .42, drop: .92, w: .38, tilt: .15, wind: 1.15, yOff: .06 },
          { count: 4, len: 1.70, arch: .15, drop: 1.12, w: .34, tilt: .08, wind: .85, yOff: -.04 },
        ]
      : [
          { count: 4, len: 1.42, arch: .78, drop: .68, w: .35, tilt: .08, wind: 0, yOff: .14 },
          { count: 6, len: 1.92, arch: .56, drop: 1.15, w: .40, tilt: -.06, wind: 0, yOff: .07 },
          { count: 5, len: 1.74, arch: .26, drop: 1.48, w: .36, tilt: .05, wind: 0, yOff: -.02 },
        ]

    tiers.forEach((tier, tIdx) => {
      for (let f = 0; f < tier.count; f++) {
        let yaw = phase + tIdx * .55 + f * (Math.PI * 2 / tier.count)
        if (windswept) yaw = -.65 + (f / Math.max(1, tier.count - 1) - .5) * 1.65 + (tIdx - 1) * .18
        addSculptedFrond(
          cx, cy + tier.yOff, cz, yaw,
          tier.len * frondScale, tier.arch * frondScale, tier.drop * frondScale,
          tier.w * frondScale, tier.tilt, tier.wind,
        )
      }
    })
  }

  switch (variant) {
    case 'tall':
      addSinglePalm(0, 0, 5.1, -.65, .15, .52, -.12, .25, .13, 12, .3)
      break
    case 'young':
      addSinglePalm(0, 0, 2.55, .12, .06, -.05, 0, .27, .19, 6, .7)
      break
    case 'leaning':
      addSinglePalm(0, 0, 3.85, 2.35, .45, -.42, -.08, .25, .13, 11, 1.2)
      break
    case 'twin':
      addSinglePalm(-.16, -.06, 4.75, -.82, .22, .22, -.05, .23, .125, 11, .4)
      addSinglePalm(.18, .08, 3.35, .95, -.28, -.16, .08, .20, .12, 9, 2.1)
      break
    case 'windswept':
      addSinglePalm(0, 0, 4.45, .85, .12, -.18, .04, .24, .13, 11, .1, true)
      break
    case 'triple':
      addSinglePalm(0, -.04, 5.15, .38, .14, -.12, 0, .24, .125, 12, .5)
      addSinglePalm(-.24, .12, 3.65, -1.02, .36, .18, -.06, .20, .12, 9, 1.9)
      addSinglePalm(.22, .14, 2.55, .92, .48, -.14, -.04, .18, .115, 7, 3.6)
      break
  }
  return out
}

function buildPalm(cluster: boolean): MeshData {
  return buildPalmVariant(cluster ? 'triple' : 'tall')
}

function buildMangrove(young: boolean): MeshData {
  const out = emptyData()
  const bark = [0x66422b, 0x7c5438, 0x906444]
  const rootCount = young ? 8 : 16
  const reachMax = young ? .95 : 1.75
  const topRootY = young ? .95 : 1.35
  const rootDepth = young ? -.72 : -.95

  for (let i = 0; i < rootCount; i++) {
    const a = i * (Math.PI * 2 / rootCount) + (i % 3) * .15
    const reach = reachMax * (.62 + (i % 3) * .20)
    const startY = topRootY * (.60 + (i % 2) * .40)
    const elbow = new Vector3(Math.cos(a) * reach * .58, startY * .74, Math.sin(a) * reach * .58)
    pushTube(out, [
      new Vector3(Math.cos(a) * .14, startY, Math.sin(a) * .14),
      elbow,
      new Vector3(Math.cos(a) * reach * .92, .12, Math.sin(a) * reach * .92),
      new Vector3(Math.cos(a) * reach, rootDepth, Math.sin(a) * reach),
    ], young ? [.045, .036, .03, .024] : [.068, .054, .042, .032], 4, bark, 0, .02)
    if (!young || i % 2 === 0) {
      const aSplit = a + (i % 2 ? .32 : -.32)
      pushTube(out, [
        elbow,
        new Vector3(Math.cos(aSplit) * reach * .94, .18, Math.sin(aSplit) * reach * .94),
        new Vector3(Math.cos(aSplit) * reach * 1.16, rootDepth, Math.sin(aSplit) * reach * 1.16),
      ], [.04, .032, .024], 4, bark, 0, .02)
    }
  }
  const trunk = [new Vector3(0, .58, 0), new Vector3(.06, topRootY + .48, -.03), new Vector3(-.04, topRootY + .98, .04)]
  pushTube(out, trunk, young ? [.105, .07, .045] : [.19, .135, .09], 5, bark, 0, .05)

  if (young) {
    const twigs = [[-.44, 2.28, .32], [.48, 2.42, .24], [.05, 2.72, -.42], [-.18, 2.55, -.15]] as const
    twigs.forEach(([x, y, z], i) => {
      pushTube(out, [trunk[2], new Vector3(x, y, z)], [.042, .024], 4, bark, .04, .10)
      pushLeafCluster(out, x, y + .16, z, .48, .34, .46, 0x5c772e, 0x76923c, 0x91a84a, 0x9cb352, .20, i * 19 + 5, 18)
    })
  } else {
    const boughs = [
      [-1.08, 2.42, .68], [1.14, 2.52, .52], [.48, 2.75, -1.08], [-.82, 2.82, -.92],
      [0, 3.22, .08], [-.52, 2.95, .28], [.62, 2.98, -.28],
    ] as const
    boughs.forEach(([x, y, z], i) => {
      pushTube(out, [trunk[2], new Vector3(x * .58, (trunk[2].y + y) * .5, z * .58), new Vector3(x, y, z)],
        [.08, .052, .032], 4, bark, .04, .12)
      pushLeafCluster(out, x, y + .22, z, .88, .54, .84,
        0x5a752d, 0x75913b, 0x90a748, 0xa2b655, .22, i * 23 + 11, 28)
    })
  }
  return out
}

function buildCattail(): MeshData {
  const out = emptyData()
  const reeds = [0x58742f, 0x6f8b3c, 0x829c46]
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399
    const ox = Math.cos(a) * (i % 4) * .065, oz = Math.sin(a) * (i % 4) * .065
    pushCurvedBlade(out, ox, -.08, oz, a, .32 + (i % 3) * .12, .68 + (i % 3) * .22,
      .58 + (i % 3) * .24, .034, reeds[i % 3], reeds[(i + 1) % 3], .03, .28)
  }
  for (let c = 0; c < 4; c++) {
    const a = c * 1.6 + .3
    const ox = Math.cos(a) * .09, oz = Math.sin(a) * .09
    const h = 1.02 + (c % 2) * .18
    pushTube(out, [new Vector3(ox, -.08, oz), new Vector3(ox * 1.6, h, oz * 1.6)],
      [.018, .012], 4, [0x617a34], .02, .22)
    pushPrism(out, ox * 1.54, h - .09, oz * 1.54, .038, .12, .038, 0x5c341d, .22, a, 6)
  }
  return out
}

function buildWaterGrass(): MeshData {
  const out = emptyData()
  const greens = [0x4c7c56, 0x658e4a, 0x86a048]
  for (let i = 0; i < 18; i++) {
    const a = i * 2.399
    const ox = Math.cos(a) * (i % 4) * .07, oz = Math.sin(a) * (i % 4) * .07
    pushCurvedBlade(out, ox, -.08, oz, a, .36 + (i % 3) * .12, .52 + (i % 3) * .18,
      .45 + (i % 3) * .16, .042, greens[i % 3], greens[(i + 1) % 3], .03, .26)
  }
  return out
}

function buildDuneGrass(): MeshData {
  const out = emptyData()
  const blades = [0x78843b, 0x919b47, 0xa8aa52]
  for (let i = 0; i < 18; i++) {
    const a = i * 2.399
    const ox = Math.cos(a) * (i % 3) * .075, oz = Math.sin(a) * (i % 3) * .075
    pushCurvedBlade(out, ox, -.04, oz, a, .38 + (i % 3) * .14, .52 + (i % 3) * .16,
      .40 + (i % 3) * .14, .038, blades[i % 3], blades[(i + 1) % 3], .03, .26)
  }
  for (let s = 0; s < 5; s++) {
    const a = s * 1.25 + .2
    const dx = Math.cos(a), dz = Math.sin(a)
    const tipX = dx * .34, tipZ = dz * .34, tipY = .92 + (s % 2) * .14
    pushTube(out, [new Vector3(dx * .04, -.04, dz * .04), new Vector3(dx * .16, tipY * .58, dz * .16), new Vector3(tipX, tipY, tipZ)],
      [.015, .012, .009], 4, [0x989e4b], .02, .28)
    for (let g = 0; g < 4; g++) {
      const gt = .76 + g * .07
      pushPrism(out, dx * .34 * gt + (g % 2 ? -dz : dz) * .02, tipY * gt + .02,
        dz * .34 * gt + (g % 2 ? dx : -dx) * .02, .034, .048, .034, 0xe4ce90, .30, a + g, 5)
    }
  }
  return out
}

function buildDryGrass(): MeshData {
  const out = emptyData()
  const palette = [0xc4954a, 0xd9b065, 0xae7f39]
  for (let i = 0; i < 20; i++) {
    const a = i * 2.399
    pushCurvedBlade(out, Math.cos(a) * (i % 3) * .06, -.04, Math.sin(a) * (i % 3) * .06,
      a, .34 + (i % 3) * .12, .44 + (i % 2) * .14, .32 + (i % 3) * .10, .036,
      palette[i % 3], palette[(i + 1) % 3], .03, .24)
  }
  return out
}

function buildSpinifex(): MeshData {
  const out = emptyData()
  const straw = [0xd6be7d, 0xc7a762, 0xe6d294]
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399
    const tilt = .18 + (i % 5) * .20
    pushCurvedBlade(out, 0, .05, 0, a, .48 * Math.sin(tilt) + .18, .44 * Math.cos(tilt),
      .38 * Math.cos(tilt) - .06, .030, straw[i % 3], straw[(i + 1) % 3], .03, .22)
  }
  return out
}

function buildBeachCreeper(): MeshData {
  const out = emptyData()
  const leaves = [0x6b8834, 0x82a043, 0x5d782d]
  const petals = [0x8b5ae4, 0xa87df4, 0x996beb]
  for (let r = 0; r < 5; r++) {
    const a = r * 1.25 + .25
    const dx = Math.cos(a), dz = Math.sin(a)
    pushTube(out, [new Vector3(0, .025, 0), new Vector3(dx * .46, .045, dz * .46), new Vector3(dx * .95, .02, dz * .95)],
      [.020, .015, .010], 4, [0x647a2f], .02, .08)
    for (let k = 1; k <= 4; k++) {
      const side = k % 2 ? 1 : -1
      const lx = dx * k * .22 - dz * side * .12, lz = dz * k * .22 + dx * side * .12
      pushFoldedLeaf(out, lx, .05, lz, a + side * .9, 1.35, .15 * side, .085, .15,
        leaves[0], leaves[(k + r) % 3], .08)
    }
    if (r % 2 === 0) {
      pushPetaledCup(out, dx * .54, .11, dz * .54, .11, .075, a, .24, petals[r % 3], 0xb896f8, 0xf6ecff, 5, .14)
    }
  }
  pushPetaledCup(out, 0, .14, 0, .12, .085, .5, .12, petals[1], 0xb896f8, 0xf6ecff, 5, .14)
  return out
}

function buildSucculent(): MeshData {
  const out = emptyData()
  const teal = [0x588c78, 0x6ea48e, 0xc96e74]
  for (const [cx, cz, s] of [[0, 0, 1], [-.24, .14, .78], [.23, -.15, .82], [.04, .24, .65]] as const) {
    for (let i = 0; i < 14; i++) {
      const a = cx * 4 + i * 2.399
      const ring = i < 6 ? .65 : 1.0
      pushCurvedBlade(out, cx, -.02, cz, a, .26 * s * ring, .24 * s * (1.2 - ring * .35),
        .18 * s * (1.2 - ring * .3), .055 * s, teal[0], i % 2 ? teal[2] : teal[1], .04, .06, true)
    }
  }
  return out
}

function buildDriftwood(): MeshData {
  const out = emptyData()
  const log = [0xb69a74, 0xc9af8a, 0xd8c2a0]
  pushTube(out, [new Vector3(-.68, .08, .12), new Vector3(-.18, .13, .04), new Vector3(.28, .15, -.04), new Vector3(.68, .11, -.12)],
    [.14, .12, .10, .065], 6, log, 0, 0, .22)
  pushTube(out, [new Vector3(.02, .14, 0), new Vector3(.38, .34, .28)],
    [.075, .035], 5, log, 0, 0)
  for (let i = 0; i < 7; i++) {
    const a = i * .9
    pushCurvedBlade(out, -.18, .10, .04, a, .22, .30, .24, .028, 0x7e8c3d, 0xa2ab4c, .02, .16)
  }
  return out
}

function buildSeaGrape(): MeshData {
  const out = emptyData()
  const bark = [0x6e4a32, 0x825a3e]
  const stems = [[0, 0, 0, -.36, .88, .30], [0, 0, 0, .40, .95, .18], [0, 0, 0, .06, 1.08, -.38], [0, 0, 0, -.12, .75, -.28]] as const
  stems.forEach(([x0, y0, z0, x1, y1, z1], idx) => {
    pushTube(out, [new Vector3(x0, y0 - .1, z0), new Vector3(x1 * .52, y1 * .56, z1 * .52), new Vector3(x1, y1, z1)],
      [.068, .045, .026], 4, bark, 0, .06)
    for (let k = 0; k < 7; k++) {
      const a = idx * 1.9 + k * .95
      const lx = x1 * .76 + Math.cos(a) * .28, lz = z1 * .76 + Math.sin(a) * .28
      const ly = y1 * (.70 + (k % 3) * .16) + .08
      pushFoldedLeaf(out, lx, ly, lz, a, .95 + (k % 2) * .35, (k % 2 ? .2 : -.2), .14, .22, 0x6f8b39, 0x8da44a, .16)
    }
    for (let g = 0; g < 3; g++) {
      pushPrism(out, x1 * .84 + g * .04, y1 - .14 - g * .07, z1 * .84, .055, .055, .055, 0x73844b, .16, g, 5)
    }
  })
  return out
}

function buildHibiscus(): MeshData {
  const out = emptyData()
  pushLeafCluster(out, 0, .46, 0, .62, .44, .58, 0x4b6d29, 0x638534, 0x78983e, 0x78983e, .14, 17, 30)
  for (let i = 0; i < 7; i++) {
    const a = i * (Math.PI * 2 / 7) + .3
    const r = i === 0 ? .14 : .44
    const y = i === 0 ? .90 : .60 + (i % 2) * .18
    pushPetaledCup(out, Math.cos(a) * r, y, Math.sin(a) * r, .17, .09, -a, .52,
      i % 2 ? 0xf2684b : 0xf67a58, 0xfb966e, 0xc93f2b, 5, .20, true)
  }
  return out
}

function buildBougainvillea(): MeshData {
  const out = emptyData()
  const bark = [0x6b4832, 0x7c563c]
  for (let b = 0; b < 4; b++) {
    const a = b * 1.57 + .2
    pushTube(out, [new Vector3(0, -.05, 0), new Vector3(Math.cos(a) * .48, .55, Math.sin(a) * .48)],
      [.045, .022], 4, bark, 0, .06)
  }
  pushLeafCluster(out, 0, .45, 0, .68, .44, .64, 0x526f2b, 0x698636, 0xd42c7e, 0xf0569e, .16, 41, 36)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399
    const r = .20 + (i % 3) * .22
    const y = .48 + (i % 3) * .18
    pushPetaledCup(out, Math.cos(a) * r, y, Math.sin(a) * r, .16, .08, -a, .48,
      0xd42c7e, 0xf258a0, 0xf8b4d4, 3, .20)
  }
  return out
}

function buildAgave(): MeshData {
  const out = emptyData()
  const palette = [0x679185, 0x80aa9d, 0x97bfb3]
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399
    const tier = i < 7 ? .58 : i < 14 ? .82 : 1.0
    pushCurvedBlade(out, 0, -.04, 0, a, .56 * tier, .54 * (1.28 - tier * .35),
      .42 * (1.28 - tier * .35), .092 * tier, palette[i % 3], palette[(i + 1) % 3], .03, .06, true)
  }
  return out
}

function buildSpiderLily(): MeshData {
  const out = emptyData()
  for (let i = 0; i < 14; i++) {
    const a = i * 2.399
    pushCurvedBlade(out, 0, -.04, 0, a, .44, .34, .22, .055, 0x5c8031, 0x76983d, .03, .14)
  }
  for (let s = 0; s < 3; s++) {
    const a = s * 2.1 + .2
    const x = Math.cos(a) * .14, z = Math.sin(a) * .14, y = .60 + (s % 2) * .12
    pushTube(out, [new Vector3(0, -.04, 0), new Vector3(x, y, z)], [.018, .013], 4, [0x638534], .02, .20)
    pushPetaledCup(out, x, y + .04, z, .16, .06, a, .18, 0xfff8ec, 0xffffff, 0xe8ebb2, 6, .22)
  }
  return out
}

function buildCoastalScrub(): MeshData {
  const out = emptyData()
  pushLeafCluster(out, 0, .40, 0, .68, .48, .62, 0x5c6a27, 0x7c8a34, 0x9aa444, 0xa8af4e, .14, 61, 34)
  return out
}

function buildFern(): MeshData {
  const out = emptyData()
  const greens = [0x587a2c, 0x709038, 0x86a344]
  for (let i = 0; i < 8; i++) {
    const a = i * (Math.PI * 2 / 8) + (i % 2) * .18
    const s = i % 2 ? .95 : .78
    pushPinnateFrond(out, 0, .02, 0, a, .62 * s, .34 * s, .24 * s, 7, .12 * s,
      greens[0], greens[1], greens[2], .03, .18, .06)
  }
  return out
}

function compileGeometry(data: MeshData) {
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(data.positions), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(data.colors), 3))
  geo.setAttribute('aLeafSway', new BufferAttribute(new Float32Array(data.sways), 1))
  geo.setIndex(data.indices)
  geo.computeVertexNormals()
  return geo
}

const templateCache = new Map<CoastalSpecies, BufferGeometry>()
function getSpeciesGeometry(species: CoastalSpecies): BufferGeometry {
  let cached = templateCache.get(species)
  if (cached) return cached
  const data = (() => {
    switch (species) {
      case 'almond': return buildAlmond()
      case 'casuarina': return buildCasuarina()
      case 'pandanus': return buildPandanus()
      case 'palm': return buildPalm(false)
      case 'palmYoung': return buildPalmVariant('young')
      case 'palmLeaning': return buildPalmVariant('leaning')
      case 'palmTwin': return buildPalmVariant('twin')
      case 'palmWindswept': return buildPalmVariant('windswept')
      case 'palmTriple': return buildPalmVariant('triple')
      case 'palmCluster': return buildPalm(true)
      case 'mangrove': return buildMangrove(false)
      case 'mangroveYoung': return buildMangrove(true)
      case 'cattail': return buildCattail()
      case 'waterGrass': return buildWaterGrass()
      case 'duneGrass': return buildDuneGrass()
      case 'dryGrass': return buildDryGrass()
      case 'spinifex': return buildSpinifex()
      case 'beachCreeper': return buildBeachCreeper()
      case 'succulent': return buildSucculent()
      case 'driftwood': return buildDriftwood()
      case 'seaGrape': return buildSeaGrape()
      case 'hibiscus': return buildHibiscus()
      case 'bougainvillea': return buildBougainvillea()
      case 'agave': return buildAgave()
      case 'spiderLily': return buildSpiderLily()
      case 'coastalScrub': return buildCoastalScrub()
      case 'fern': return buildFern()
    }
  })()
  cached = compileGeometry(data)
  templateCache.set(species, cached)
  return cached
}

function createFloraMaterial(wind: WindUniform) {
  const applyWind: MeshStandardMaterial['onBeforeCompile'] = shader => {
    shader.uniforms.floraSeconds = wind
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLeafSway;\nuniform float floraSeconds;')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 floraOrigin = instanceMatrix * vec4(0., 0., 0., 1.);
        float floraPhase = floraOrigin.x * .31 + floraOrigin.z * .27;
        float floraGust = sin(floraSeconds * 1.45 + floraPhase) * .65 + sin(floraSeconds * 2.4 + floraPhase * 1.7) * .35;
        transformed.x += aLeafSway * floraGust * .11 * ${coastWind.x};
        transformed.z += aLeafSway * floraGust * .11 * ${coastWind.z};
        transformed.y += aLeafSway * floraGust * .035;
      `)
  }
  const material = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: .84,
    side: DoubleSide,
  })
  const depth = new MeshDepthMaterial({ side: DoubleSide })
  material.onBeforeCompile = depth.onBeforeCompile = applyWind
  return { material, depth }
}

export class CoastalFloraField {
  private readonly placements = new Map<CoastalSpecies, Matrix4[]>()
  private readonly pos = new Vector3()
  private readonly euler = new Euler(0, 0, 0, 'YXZ')
  private readonly quat = new Quaternion()
  private readonly scl = new Vector3()

  add(species: CoastalSpecies, x: number, y: number, z: number, scale = 1, yaw = 0, tiltX = 0, tiltZ = 0, stretchY = 1) {
    let list = this.placements.get(species)
    if (!list) {
      list = []
      this.placements.set(species, list)
    }
    this.pos.set(x, y, z)
    this.euler.set(tiltX, yaw, tiltZ)
    this.quat.setFromEuler(this.euler)
    this.scl.set(scale, scale * stretchY, scale)
    list.push(new Matrix4().compose(this.pos, this.quat, this.scl))
  }

  /**
   * Place an odd-numbered cluster (1, 3, or 5 plants) of mixed heights anchored on sampled terrain.
   */
  addCluster(
    cx: number,
    cz: number,
    count: 1 | 3 | 5,
    spread: number,
    speciesPool: readonly CoastalSpecies[],
    sampleY: (x: number, z: number) => number | undefined,
    random: () => number,
    scaleRange: readonly [number, number] = [.78, 1.24],
    clear?: (x: number, z: number) => boolean,
  ) {
    const heightBands = count === 1
      ? [scaleRange[1] * .94]
      : count === 3
        ? [scaleRange[1], (scaleRange[0] + scaleRange[1]) * .5, scaleRange[0]]
        : [scaleRange[1], scaleRange[1] * .88, (scaleRange[0] + scaleRange[1]) * .5, scaleRange[0] * 1.15, scaleRange[0]]
    for (let i = 0; i < count; i++) {
      const r = i === 0 ? 0 : spread * (.48 + random() * .52)
      const a = (i - 1) * (Math.PI * 2 / Math.max(1, count - 1)) + random() * .9
      const x = cx + Math.cos(a) * r
      const z = cz + Math.sin(a) * r
      if (clear?.(x, z)) continue
      const y = sampleY(x, z)
      if (y === undefined) continue
      const species = speciesPool[i === 0 ? 0 : Math.floor(random() * speciesPool.length)]
      const scale = heightBands[i] * (.92 + random() * .16)
      const yaw = random() * Math.PI * 2
      const tiltX = (random() - .5) * .12
      const tiltZ = (random() - .5) * .12
      this.add(species, x, y, z, scale, yaw, tiltX, tiltZ, .94 + random() * .14)
    }
  }

  get totalInstances() {
    let total = 0
    for (const list of this.placements.values()) total += list.length
    return total
  }

  build(name: string, wind: WindUniform, shadows = true) {
    const group = new Group()
    group.name = name
    const { material, depth } = createFloraMaterial(wind)
    for (const [species, matrices] of this.placements.entries()) {
      if (!matrices.length) continue
      const geo = getSpeciesGeometry(species).clone()
      const mesh = new InstancedMesh(geo, material, matrices.length)
      mesh.name = `${name} · ${species}`
      mesh.castShadow = shadows && !/Creeper|Grass|spinifex|succulent|fern/.test(species)
      mesh.receiveShadow = shadows
      mesh.customDepthMaterial = depth
      for (let i = 0; i < matrices.length; i++) mesh.setMatrixAt(i, matrices[i])
      mesh.instanceMatrix.needsUpdate = true
      group.add(mesh)
    }
    return group
  }
}

export function previewSeed(x: number, z: number) {
  return randomSequence(Math.round(Math.abs(x * 73 + z * 197)) + 409)
}
