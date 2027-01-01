import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, InstancedMesh, Matrix4,
  MeshDepthMaterial, MeshStandardMaterial, Quaternion, Vector3,
} from 'three'
import { coastWind } from './coastWind'
import { Geometry, randomSequence, type Point } from '../terrain/geometry'

export const coastalFoliage = {
  jade: 0x228452,
  lime: 0x48c760,
  chartreuse: 0x82e45a,
  fern: 0x30a963,
} as const

// Paired harmonies per tree/bush so each cluster has a clear dominant hue
// with sunlit highlights, matching the target illustration.
const clusterPalettes: readonly (readonly [number, number, number])[] = [
  [coastalFoliage.jade, coastalFoliage.lime, coastalFoliage.fern],
  [coastalFoliage.chartreuse, coastalFoliage.fern, coastalFoliage.lime],
  [coastalFoliage.lime, coastalFoliage.fern, coastalFoliage.jade],
  [coastalFoliage.fern, coastalFoliage.chartreuse, coastalFoliage.lime],
]

export type WindUniform = { value: number }

let sharedLeafGeometry: BufferGeometry | undefined
function leafCardGeometry() {
  if (sharedLeafGeometry) return sharedLeafGeometry
  // Slightly cupped 6-vertex leaf silhouette (2 triangles on each side of midrib).
  const geometry = new BufferGeometry()
  const positions = new Float32Array([
    0, -.21, 0,
    -.15, -.02, .035,
    0, 0, -.018,
    .15, -.02, .035,
    -.11, .14, .025,
    .11, .14, .025,
    0, .25, .045,
  ])
  const indices = [
    0, 1, 2,
    0, 2, 3,
    1, 4, 2,
    2, 5, 3,
    4, 6, 2,
    2, 6, 5,
  ]
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  sharedLeafGeometry = geometry
  return geometry
}

export function createLeafCardMaterial(wind: WindUniform) {
  const material = new MeshStandardMaterial({
    roughness: .76,
    metalness: 0,
    side: DoubleSide,
  })
  const depth = new MeshDepthMaterial({ side: DoubleSide })
  const applyWind: MeshStandardMaterial['onBeforeCompile'] = shader => {
    shader.uniforms.foliageWind = wind
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float foliageWind;')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 worldPivot = vec4(0., 0., 0., 1.);
        #ifdef USE_INSTANCING
          worldPivot = instanceMatrix * worldPivot;
        #endif
        worldPivot = modelMatrix * worldPivot;
        float phase = worldPivot.x * .47 + worldPivot.z * .39 + worldPivot.y * .61;
        float gust = sin(foliageWind * 1.35 + phase);
        float flutter = sin(foliageWind * 2.6 + phase * 1.7 + position.y * 4.5);
        float tip = smoothstep(-.18, .25, position.y);
        transformed.x += tip * (gust * .055 * ${coastWind.x} + flutter * .022);
        transformed.z += tip * (gust * .055 * ${coastWind.z} + flutter * .022);
        transformed.y += tip * .026 * gust;
      `)
  }
  material.onBeforeCompile = depth.onBeforeCompile = applyWind
  return { material, depth }
}

type Card = { matrix: Matrix4; color: number }

export class LeafClusterBuilder {
  private cards: Card[] = []
  private readonly low: boolean
  private readonly dummyPos = new Vector3()
  private readonly dummyQuat = new Quaternion()
  private readonly dummyScale = new Vector3()
  private readonly dummyEuler = new Euler(0, 0, 0, 'YXZ')
  private readonly outward = new Vector3()
  private readonly up = new Vector3(0, 1, 0)
  private readonly lookQuat = new Quaternion()
  private readonly tint = new Color()
  private readonly accent = new Color()

  constructor(low = typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4) {
    this.low = low
  }

  // Pack instanced leaf cards across an ellipsoidal cluster shell.
  lobe(center: Point, radii: Point, paletteIndex: number, random: () => number, count?: number) {
    const [cx, cy, cz] = center
    const [rx, ry, rz] = radii
    const avg = (rx + ry + rz) / 3
    const targetCount = count ?? Math.max(18, Math.round((this.low ? 22 : 34) * Math.min(2.2, avg / .65)))
    const [primaryHex, secondaryHex, highlightHex] = clusterPalettes[Math.abs(paletteIndex) % clusterPalettes.length]
    const golden = Math.PI * (3 - Math.sqrt(5))

    for (let i = 0; i < targetCount; i++) {
      const t = (i + .5) / targetCount
      const yUnit = 1 - 2 * t
      const ring = Math.sqrt(Math.max(0, 1 - yUnit * yUnit))
      const theta = golden * i + (random() - .5) * .45
      const nx = Math.cos(theta) * ring
      const nz = Math.sin(theta) * ring
      const ny = yUnit

      // Layer two shells slightly so the rounded mass looks dense without gaps.
      const shell = .78 + .26 * random()
      const px = cx + nx * rx * shell
      const py = cy + ny * ry * shell
      const pz = cz + nz * rz * shell

      this.outward.set(nx, ny, nz).normalize()
      this.lookQuat.setFromUnitVectors(this.up, this.outward)
      this.dummyEuler.set(
        (random() - .5) * 1.15,
        random() * Math.PI * 2,
        (random() - .5) * .95,
      )
      this.dummyQuat.setFromEuler(this.dummyEuler).premultiply(this.lookQuat)

      const cardScale = Math.max(.42, avg * (.52 + .34 * random()))
      this.dummyPos.set(px, py, pz)
      this.dummyScale.set(cardScale * (.88 + .28 * random()), cardScale * (.92 + .30 * random()), cardScale)
      const matrix = new Matrix4().compose(this.dummyPos, this.dummyQuat, this.dummyScale)

      const pick = random()
      const baseHex = pick < .56 ? primaryHex : pick < .86 ? secondaryHex : highlightHex
      this.tint.setHex(baseHex)
      // Subtle top-sunward lift and lower-underside depth per card.
      const sunBias = .84 + .26 * Math.max(0, ny * .65 + nx * .25 + .35)
      this.accent.setHex(highlightHex)
      this.tint.multiplyScalar(sunBias)
      if (ny > .35 && random() > .55) this.tint.lerp(this.accent, .22)
      this.cards.push({ matrix, color: this.tint.getHex() })
    }
  }

  bush(at: Point, scale: number, paletteIndex: number, random: () => number) {
    const [x, y, z] = at
    const lobes = 2 + Math.floor(random() * 2)
    for (let i = 0; i < lobes; i++) {
      const a = i * 2.3 + random() * .9
      const dist = i === 0 ? 0 : scale * (.34 + random() * .18)
      const r = scale * (i === 0 ? .62 : .44 + random() * .12)
      this.lobe(
        [x + Math.cos(a) * dist, y + r * (.58 + (i === 0 ? .14 : 0)), z + Math.sin(a) * dist],
        [r * 1.12, r * .88, r * 1.08],
        paletteIndex + (i === 2 ? 1 : 0),
        random,
      )
    }
  }

  tree(wood: Geometry, root: Point, height: number, phase: number, paletteIndex: number,
      random: () => number, barkHex = 0x765038) {
    const [x, y, z] = root
    const leanX = Math.cos(phase) * height * .14
    const leanZ = Math.sin(phase) * height * .14
    const fork: Point = [x + leanX * .65, y + height * .56, z + leanZ * .65]
    const crown: Point = [x + leanX, y + height * .84, z + leanZ]
    const trunkR = Math.max(.08, height * .042)
    wood.post([x, y - .25, z], fork, trunkR, barkHex)
    wood.post(fork, crown, trunkR * .72, barkHex)

    const lobeCount = 3 + (height > 4.2 ? 2 : 1)
    for (let i = 0; i < lobeCount; i++) {
      const a = phase + i * 2.399
      const top = i === 0
      const spread = top ? 0 : height * (.20 + .08 * (i % 2))
      const ly = crown[1] + (top ? height * .14 : (.04 - .06 * (i % 2)) * height)
      const tip: Point = [crown[0] + Math.cos(a) * spread, ly, crown[2] + Math.sin(a) * spread]
      if (!top) wood.post(fork, tip, trunkR * .44, barkHex)
      const r = height * (top ? .26 : .20 + random() * .05)
      this.lobe(tip, [r * 1.08, r * .92, r * 1.06], paletteIndex + (i % 3 === 2 ? 1 : 0), random)
    }
  }

  get count() {
    return this.cards.length
  }

  build(name: string, wind: WindUniform, shadows = true) {
    const { material, depth } = createLeafCardMaterial(wind)
    const mesh = new InstancedMesh(leafCardGeometry(), material, Math.max(1, this.cards.length))
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = shadows
    mesh.customDepthMaterial = depth
    const color = new Color()
    this.cards.forEach((card, i) => {
      mesh.setMatrixAt(i, card.matrix)
      mesh.setColorAt(i, color.setHex(card.color))
    })
    mesh.count = this.cards.length
    mesh.visible = this.cards.length > 0
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return mesh
  }
}

export function buildTreeGroup(x: number, y: number, z: number, height: number, phase: number,
    paletteIndex: number, wind: WindUniform, shadows = true) {
  const random = randomSequence(Math.round(Math.abs(x * 73 + z * 139 + height * 31)) + 17)
  const wood = new Geometry()
  const leaves = new LeafClusterBuilder()
  leaves.tree(wood, [0, 0, 0], height, phase, paletteIndex, random)
  const group = wood.build('Autumn tree trunk', shadows, .86)
  group.add(leaves.build('Autumn tree canopy', wind, shadows))
  group.position.set(x, y, z)
  return group
}
