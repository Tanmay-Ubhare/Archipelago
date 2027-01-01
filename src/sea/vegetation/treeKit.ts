import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial,
  Quaternion, Vector3,
} from 'three'
import { coastWind } from './coastWind'
import { Geometry, randomSequence, type Point } from '../terrain/geometry'
import { coastalFoliage, type WindUniform } from './foliage'

export type TreeType = 'tall' | 'wide' | 'young'

const barkDark = new Color(0x523422)
const barkMid = new Color(0x744b32)
const barkLight = new Color(0x8c5e3f)

const leafHues = [
  coastalFoliage.jade,
  coastalFoliage.lime,
  coastalFoliage.chartreuse,
  coastalFoliage.fern,
] as const

// Shared per-frame camera/boat positions for fading trees between camera and boat.
const sharedCameraPos = { value: new Vector3(0, 12, 14) }
const sharedBoatPos = { value: new Vector3(0, 0, 0) }
export function updateTreeFadeFocus(cameraPos: Vector3, boatX: number, boatZ: number) {
  sharedCameraPos.value.copy(cameraPos)
  sharedBoatPos.value.set(boatX, 0.8, boatZ)
}

type TubeData = {
  positions: number[]
  colors: number[]
  sway: number[]
  indices: number[]
}

function appendTaperedTube(
  out: TubeData,
  path: readonly Vector3[],
  radii: readonly number[],
  radialSegments: number,
  rootFlarePhase: number | undefined,
  swayStart: number,
  swayEnd: number,
) {
  const baseVertex = out.positions.length / 3
  const ringStride = radialSegments + 1
  const tangent = new Vector3()
  const normal = new Vector3()
  const binormal = new Vector3()
  const ref = new Vector3(0, 0, 1)
  const color = new Color()

  for (let i = 0; i < path.length; i++) {
    const t = i / (path.length - 1)
    if (i === 0) tangent.subVectors(path[1], path[0]).normalize()
    else if (i === path.length - 1) tangent.subVectors(path[i], path[i - 1]).normalize()
    else tangent.subVectors(path[i + 1], path[i - 1]).normalize()

    if (Math.abs(tangent.dot(ref)) > .92) ref.set(1, 0, 0)
    else ref.set(0, 0, 1)
    normal.crossVectors(tangent, ref).normalize()
    binormal.crossVectors(tangent, normal).normalize()

    const r = radii[i]
    const swayVal = swayStart + (swayEnd - swayStart) * (t * t)
    color.copy(barkDark).lerp(barkMid, Math.min(1, t * 2.2))
    if (t > .45) color.lerp(barkLight, (t - .45) / .55 * .7)

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2
      const flare = rootFlarePhase !== undefined && t < .28
        ? 1 + (.32 * Math.cos(5 * theta + rootFlarePhase)) * (1 - t / .28)
        : 1
      const rr = r * flare
      const cos = Math.cos(theta), sin = Math.sin(theta)
      out.positions.push(
        path[i].x + (normal.x * cos + binormal.x * sin) * rr,
        path[i].y + (normal.y * cos + binormal.y * sin) * rr,
        path[i].z + (normal.z * cos + binormal.z * sin) * rr,
      )
      out.colors.push(color.r, color.g, color.b)
      out.sway.push(swayVal)
    }
  }

  for (let i = 0; i < path.length - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = baseVertex + i * ringStride + j
      const b = a + 1
      const c = a + ringStride
      const d = c + 1
      out.indices.push(a, c, b, b, c, d)
    }
  }
}

let sharedLeafCard: BufferGeometry | undefined
function smallLeafCardGeometry() {
  if (sharedLeafCard) return sharedLeafCard
  const geometry = new BufferGeometry()
  const positions = new Float32Array([
    0, -.155, .008,
    -.13, .01, .028,
    0, .17, -.008,
    .13, .01, .028,
  ])
  const indices = [
    0, 1, 2,
    0, 2, 3,
  ]
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  sharedLeafCard = geometry
  return geometry
}

const fadeShaderPars = /* glsl */ `
uniform vec3 treeFadeCam;
uniform vec3 treeFadeBoat;
varying vec3 vFadeCenter;
float fadeHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
`

const fadeClipFragment = /* glsl */ `
vec3 seg = treeFadeBoat - treeFadeCam;
float segLen2 = max(.001, dot(seg, seg));
float segT = clamp(dot(vFadeCenter - treeFadeCam, seg) / segLen2, 0., 1.);
if (segT > .05 && segT < .95) {
  vec3 closest = treeFadeCam + seg * segT;
  float distToRay = length(vFadeCenter - closest);
  float fade = smoothstep(1.2, 2.9, distToRay);
  if (fade < .99 && fadeHash(gl_FragCoord.xy) > fade) discard;
}
`

export function createSampleTreeMaterial(wind: WindUniform) {
  const material = new MeshStandardMaterial({
    roughness: .82,
    metalness: 0,
    side: DoubleSide,
  })
  const depth = new MeshDepthMaterial({ side: DoubleSide })

  const applyVertex = (isDepth: boolean): MeshStandardMaterial['onBeforeCompile'] => shader => {
    shader.uniforms.sampleTreeWind = wind
    shader.uniforms.treeFadeCam = sharedCameraPos
    shader.uniforms.treeFadeBoat = sharedBoatPos
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `
        #include <common>
        attribute vec3 aClusterNormal;
        attribute float aLeafSway;
        attribute vec3 aTreePivot;
        uniform float sampleTreeWind;
        varying vec3 vFadeCenter;
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec4 worldPivot = vec4(0., 0., 0., 1.);
        #ifdef USE_INSTANCING
          worldPivot = instanceMatrix * worldPivot;
        #endif
        worldPivot = modelMatrix * worldPivot;
        vFadeCenter = (modelMatrix * vec4(aTreePivot, 1.)).xyz;
        float phase = worldPivot.x * .52 + worldPivot.z * .44 + worldPivot.y * .68;
        float gust = sin(sampleTreeWind * 1.35 + phase);
        float flutter = sin(sampleTreeWind * 2.8 + phase * 1.9 + position.y * 5.0);
        float tip = smoothstep(-.14, .17, position.y) * aLeafSway;
        transformed.x += tip * (gust * .030 * ${coastWind.x} + flutter * .012);
        transformed.z += tip * (gust * .030 * ${coastWind.z} + flutter * .012);
        transformed.y += tip * .014 * gust;
      `)
    if (!isDepth) {
      shader.vertexShader = shader.vertexShader.replace('#include <defaultnormal_vertex>', `
        vec3 clusterObjNormal = aClusterNormal;
        #ifdef USE_INSTANCING
          clusterObjNormal = mat3(instanceMatrix) * aClusterNormal;
        #endif
        objectNormal = normalize(mix(objectNormal, normalize(clusterObjNormal), .74));
        #include <defaultnormal_vertex>
      `)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fadeShaderPars}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fadeClipFragment}`)
    }
  }

  material.onBeforeCompile = applyVertex(false)
  depth.onBeforeCompile = applyVertex(true)
  return { material, depth }
}

const treePresets: Record<TreeType, {
  trunkTopFrac: number
  baseRadiusFrac: number
  leanFrac: number
  branches: number
  reachFrac: number
  rxFrac: number
  ryFrac: number
  crownTopY: number
}> = {
  tall: {
    trunkTopFrac: .68, baseRadiusFrac: .040, leanFrac: .08,
    branches: 4, reachFrac: .15, rxFrac: .20, ryFrac: .21, crownTopY: .90,
  },
  wide: {
    trunkTopFrac: .54, baseRadiusFrac: .052, leanFrac: .11,
    branches: 5, reachFrac: .24, rxFrac: .26, ryFrac: .16, crownTopY: .82,
  },
  young: {
    trunkTopFrac: .58, baseRadiusFrac: .038, leanFrac: .12,
    branches: 3, reachFrac: .16, rxFrac: .22, ryFrac: .19, crownTopY: .85,
  },
}

type CardRecord = {
  matrix: Matrix4
  color: number
  normal: [number, number, number]
  sway: number
  pivot: [number, number, number]
}

type CoreRecord = {
  matrix: Matrix4
  color: number
  pivot: [number, number, number]
}

export class TreeGroveBuilder {
  private tube: TubeData = { positions: [], colors: [], sway: [], indices: [] }
  private cores: CoreRecord[] = []
  private cards: CardRecord[] = []
  private readonly low: boolean
  private readonly pos = new Vector3()
  private readonly quat = new Quaternion()
  private readonly scl = new Vector3()
  private readonly euler = new Euler(0, 0, 0, 'YXZ')
  private readonly up = new Vector3(0, 1, 0)
  private readonly outward = new Vector3()
  private readonly align = new Quaternion()
  private readonly tint = new Color()
  private readonly warmHighlight = new Color(coastalFoliage.chartreuse)

  constructor(low = typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4) {
    this.low = low
  }

  add(x: number, y: number, z: number, height: number, type: TreeType, seed: number, hueOffset?: number) {
    const random = randomSequence(seed)
    const spec = treePresets[type]
    const phase = random() * Math.PI * 2
    const leanX = Math.cos(phase) * height * spec.leanFrac
    const leanZ = Math.sin(phase) * height * spec.leanFrac
    const trunkTop = height * spec.trunkTopFrac
    const baseR = height * spec.baseRadiusFrac
    const steps = 6
    const trunkPts: Vector3[] = []
    const trunkRadii: number[] = []

    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const sCurve = Math.sin(t * Math.PI) * height * .026
      trunkPts.push(new Vector3(
        x + leanX * t * t + Math.sin(phase + 1.1) * sCurve,
        y - .28 + (trunkTop + .28) * t,
        z + leanZ * t * t + Math.cos(phase + 1.1) * sCurve,
      ))
      const flare = i === 0 ? 1.92 : i === 1 ? 1.28 : 1
      trunkRadii.push(baseR * (1 - .54 * t) * flare)
    }
    appendTaperedTube(this.tube, trunkPts, trunkRadii, this.low ? 7 : 9, phase, 0, .06)

    type Cluster = { center: Point; radii: Point; hueBias: number }
    const clusters: Cluster[] = []
    const baseHue = hueOffset ?? Math.floor(random() * leafHues.length)

    for (let b = 0; b < spec.branches; b++) {
      const angle = phase + b * (Math.PI * 2 / spec.branches) + (random() - .5) * .34
      const startIndex = Math.min(steps - 1, 3 + (b % 2) + (type === 'tall' ? 1 : 0))
      const origin = trunkPts[startIndex].clone()
      const reach = height * (spec.reachFrac + random() * .045)
      const tipY = y + height * (spec.trunkTopFrac + .08 + (b % 2) * .07 + random() * .04)
      const dx = Math.cos(angle), dz = Math.sin(angle)
      const mid = new Vector3(
        origin.x + dx * reach * .54,
        (origin.y + tipY) * .5 + height * .03,
        origin.z + dz * reach * .54,
      )
      const tip = new Vector3(origin.x + dx * reach, tipY, origin.z + dz * reach)
      const r0 = trunkRadii[startIndex] * .74
      appendTaperedTube(
        this.tube,
        [origin, origin.clone().lerp(mid, .55), mid.clone().lerp(tip, .55), tip],
        [r0, r0 * .78, r0 * .55, r0 * .32],
        5, undefined, .04, .09,
      )

      const rx = height * (spec.rxFrac + random() * .035)
      const ry = height * (spec.ryFrac + random() * .025)
      const rz = height * (spec.rxFrac + random() * .035)
      clusters.push({
        center: [tip.x, tip.y + ry * .12, tip.z],
        radii: [rx, ry, rz],
        hueBias: (baseHue + (b % 2 === 1 ? 1 : 0)) % leafHues.length,
      })
    }

    const apex = trunkPts[steps]
    clusters.push({
      center: [apex.x + leanX * .08, y + height * spec.crownTopY, apex.z + leanZ * .08],
      radii: [height * (spec.rxFrac * 1.05), height * (spec.ryFrac * 1.08), height * (spec.rxFrac * 1.05)],
      hueBias: (baseHue + 1) % leafHues.length,
    })

    // Adjust layer density per tree size and hardware tier while keeping zero-gap coverage.
    const sizeFactor = type === 'young' ? .62 : type === 'wide' ? 1.0 : .86
    const layers = this.low
      ? [
          { rMin: .62, rMax: .80, count: Math.round(34 * sizeFactor), scale: 1.22, shade: .68, sway: .50 },
          { rMin: .80, rMax: .94, count: Math.round(58 * sizeFactor), scale: 1.06, shade: 1.02, sway: .95 },
        ]
      : [
          { rMin: .60, rMax: .76, count: Math.round(52 * sizeFactor), scale: 1.18, shade: .64, sway: .45 },
          { rMin: .76, rMax: .88, count: Math.round(72 * sizeFactor), scale: 1.04, shade: .88, sway: .75 },
          { rMin: .88, rMax: .96, count: Math.round(88 * sizeFactor), scale: .92, shade: 1.06, sway: 1.0 },
        ]

    const golden = Math.PI * (3 - Math.sqrt(5))
    const pivot: [number, number, number] = [x, y + height * .55, z]

    clusters.forEach((cluster, cIdx) => {
      const [cx, cy, cz] = cluster.center
      const [rx, ry, rz] = cluster.radii
      this.pos.set(cx, cy, cz)
      this.quat.identity()
      this.scl.set(rx * .65, ry * .63, rz * .65)
      this.tint.setHex(leafHues[cluster.hueBias]).multiplyScalar(.50)
      this.cores.push({
        matrix: new Matrix4().compose(this.pos, this.quat, this.scl),
        color: this.tint.getHex(),
        pivot,
      })

      for (const layer of layers) {
        for (let i = 0; i < layer.count; i++) {
          const t = (i + .5) / layer.count
          const ny = 1 - 2 * t
          const ring = Math.sqrt(Math.max(0, 1 - ny * ny))
          const theta = golden * i + cIdx * 1.1 + (random() - .5) * .28
          const nx = Math.cos(theta) * ring
          const nz = Math.sin(theta) * ring
          const shell = layer.rMin + (layer.rMax - layer.rMin) * random()

          this.pos.set(cx + nx * rx * shell, cy + ny * ry * shell, cz + nz * rz * shell)
          this.outward.set(nx, ny, nz).normalize()
          this.align.setFromUnitVectors(this.up, this.outward)
          this.euler.set((random() - .5) * .68, random() * Math.PI * 2, (random() - .5) * .62)
          this.quat.setFromEuler(this.euler).premultiply(this.align)

          const s = layer.scale * (.84 + .32 * random()) * Math.max(.78, height / 5.4)
          this.scl.set(s * (.92 + .22 * random()), s * (.92 + .24 * random()), s)
          const matrix = new Matrix4().compose(this.pos, this.quat, this.scl)

          const rHue = random()
          const hue = rHue < .40
            ? leafHues[cluster.hueBias]
            : rHue < .68
              ? leafHues[(cluster.hueBias + 1) % leafHues.length]
              : rHue < .88
                ? leafHues[(cluster.hueBias + 2) % leafHues.length]
                : leafHues[(cluster.hueBias + 3) % leafHues.length]

          this.tint.setHex(hue)
          const topBias = .78 + .42 * Math.max(0, ny * .55 + .45)
          const underside = ny < -.12 ? .80 : 1
          this.tint.multiplyScalar(layer.shade * topBias * underside)
          if (ny > .28 && shell > .80 && random() > .48) this.tint.lerp(this.warmHighlight, .24)

          this.cards.push({
            matrix,
            color: this.tint.getHex(),
            normal: [this.outward.x, this.outward.y, this.outward.z],
            sway: layer.sway,
            pivot,
          })
        }
      }
    })
  }

  // Lightweight multi-lobe silhouette for distant horizons (>150 m) to keep GPU load minimal.
  static addSilhouette(target: Geometry, x: number, y: number, z: number, height: number,
      type: TreeType, phase: number, hueHex: number) {
    const spec = treePresets[type]
    const topY = y + height * spec.crownTopY
    const top: Point = [x + Math.cos(phase) * height * spec.leanFrac, topY, z + Math.sin(phase) * height * spec.leanFrac]
    target.post([x, y - .25, z], top, height * spec.baseRadiusFrac * .85, 0x6b4730)
    const rx = height * spec.rxFrac * 1.15
    const ry = height * spec.ryFrac * 1.05
    const lobeCount = type === 'wide' ? 4 : 3
    for (let i = 0; i < lobeCount; i++) {
      const a = phase + i * (Math.PI * 2 / lobeCount)
      const ox = Math.cos(a) * rx * .46
      const oz = Math.sin(a) * rx * .46
      const oy = (i % 2 ? .22 : -.12) * ry
      target.rock([top[0] + ox, top[1] + oy, top[2] + oz],
        [rx * .74, ry * .76, rx * .74], hueHex, [.14 * i, a, .12], i % 6)
    }
    target.rock([top[0], top[1] + ry * .22, top[2]], [rx * .82, ry * .80, rx * .82], hueHex, [.1, phase, .1], 4)
  }

  get count() {
    return this.cards.length
  }

  build(name: string, wind: WindUniform, shadows = true) {
    const trunkGeo = new BufferGeometry()
    trunkGeo.setAttribute('position', new BufferAttribute(new Float32Array(this.tube.positions), 3))
    trunkGeo.setAttribute('color', new BufferAttribute(new Float32Array(this.tube.colors), 3))
    trunkGeo.setAttribute('aTrunkSway', new BufferAttribute(new Float32Array(this.tube.sway), 1))
    trunkGeo.setIndex(this.tube.indices)
    trunkGeo.computeVertexNormals()

    const trunkMat = new MeshStandardMaterial({ vertexColors: true, roughness: .88 })
    const trunkDepth = new MeshDepthMaterial()
    const applyTrunkWind: MeshStandardMaterial['onBeforeCompile'] = shader => {
      shader.uniforms.trunkWind = wind
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aTrunkSway;\nuniform float trunkWind;')
        .replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float sway = aTrunkSway * sin(trunkWind * 1.15 + position.x * .3 + position.z * .3);
          transformed.x += sway * .014 * ${coastWind.x};
          transformed.z += sway * .014 * ${coastWind.z};
        `)
    }
    trunkMat.onBeforeCompile = trunkDepth.onBeforeCompile = applyTrunkWind
    const trunks = new Mesh(trunkGeo, trunkMat)
    trunks.name = name + ' · trunks'
    trunks.castShadow = trunks.receiveShadow = shadows
    trunks.customDepthMaterial = trunkDepth

    const coreGeo = new IcosahedronGeometry(1, 1)
    const coreMat = new MeshStandardMaterial({ roughness: .92, flatShading: true })
    coreMat.onBeforeCompile = shader => {
      shader.uniforms.treeFadeCam = sharedCameraPos
      shader.uniforms.treeFadeBoat = sharedBoatPos
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aTreePivot;\nvarying vec3 vFadeCenter;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFadeCenter = (modelMatrix * vec4(aTreePivot, 1.)).xyz;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fadeShaderPars}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fadeClipFragment}`)
    }
    const coreMesh = new InstancedMesh(coreGeo, coreMat, Math.max(1, this.cores.length))
    coreMesh.name = name + ' · inner cores'
    coreMesh.castShadow = false
    coreMesh.receiveShadow = shadows
    const corePivots = new Float32Array(Math.max(1, this.cores.length) * 3)
    const color = new Color()
    this.cores.forEach((c, i) => {
      coreMesh.setMatrixAt(i, c.matrix)
      coreMesh.setColorAt(i, color.setHex(c.color))
      corePivots[i * 3] = c.pivot[0]
      corePivots[i * 3 + 1] = c.pivot[1]
      corePivots[i * 3 + 2] = c.pivot[2]
    })
    coreGeo.setAttribute('aTreePivot', new InstancedBufferAttribute(corePivots, 3))
    coreMesh.count = this.cores.length
    coreMesh.visible = this.cores.length > 0
    if (coreMesh.instanceColor) coreMesh.instanceColor.needsUpdate = true

    const { material: leafMat, depth: leafDepth } = createSampleTreeMaterial(wind)
    const leafGeo = smallLeafCardGeometry().clone()
    const clusterNormals = new Float32Array(Math.max(1, this.cards.length) * 3)
    const leafSways = new Float32Array(Math.max(1, this.cards.length))
    const leafPivots = new Float32Array(Math.max(1, this.cards.length) * 3)
    const foliage = new InstancedMesh(leafGeo, leafMat, Math.max(1, this.cards.length))
    foliage.name = name + ' · leaf crowns'
    foliage.castShadow = foliage.receiveShadow = shadows
    foliage.customDepthMaterial = leafDepth

    this.cards.forEach((card, i) => {
      foliage.setMatrixAt(i, card.matrix)
      foliage.setColorAt(i, color.setHex(card.color))
      clusterNormals[i * 3] = card.normal[0]
      clusterNormals[i * 3 + 1] = card.normal[1]
      clusterNormals[i * 3 + 2] = card.normal[2]
      leafSways[i] = card.sway
      leafPivots[i * 3] = card.pivot[0]
      leafPivots[i * 3 + 1] = card.pivot[1]
      leafPivots[i * 3 + 2] = card.pivot[2]
    })
    leafGeo.setAttribute('aClusterNormal', new InstancedBufferAttribute(clusterNormals, 3))
    leafGeo.setAttribute('aLeafSway', new InstancedBufferAttribute(leafSways, 1))
    leafGeo.setAttribute('aTreePivot', new InstancedBufferAttribute(leafPivots, 3))
    foliage.count = this.cards.length
    foliage.visible = this.cards.length > 0
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true

    const group = new Group()
    group.name = name
    group.add(trunks, coreMesh, foliage)
    return { group, trunks }
  }
}

export function createSampleTree(x: number, y: number, z: number, height: number, wind: WindUniform,
    seed = 4201, low = false, type: TreeType = 'wide') {
  const builder = new TreeGroveBuilder(low)
  builder.add(0, 0, 0, height, type, seed)
  const { group, trunks } = builder.build('Phase 1 sample tree', wind, true)
  group.position.set(x, y, z)
  return { group, trunk: trunks }
}
