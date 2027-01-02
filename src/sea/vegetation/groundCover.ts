import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group,
  IcosahedronGeometry, InstancedMesh, Matrix4, MeshDepthMaterial, MeshStandardMaterial, Quaternion, Vector3,
} from 'three'
import { coastWind } from './coastWind'
import type { Point } from '../terrain/geometry'
import type { WindUniform } from './foliage'
import { GrassTuftBuilder } from './grass'

const fernPalette = [0x1a8251, 0x4caa46, 0x86c847, 0x219254] as const
const flowerHeadPalette = [0xfff4cf, 0xff425f, 0xff8036, 0xffc429, 0xf22a85] as const
const bushPalette = [0x14754c, 0x3ab451, 0x8acb42, 0x36aa73, 0x1b9051] as const

let sharedFernGeo: BufferGeometry | undefined
function fernGeometry() {
  if (sharedFernGeo) return sharedFernGeo
  const positions: number[] = []
  const indices: number[] = []
  const fronds = 6
  for (let i = 0; i < fronds; i++) {
    const a = i * (Math.PI * 2 / fronds) + (i % 2) * .18
    const dx = Math.cos(a), dz = Math.sin(a)
    const sx = -dz, sz = dx
    const len = .48 + (i % 2) * .10
    const arch = .24 + (i % 3) * .04
    const base = i * 5
    positions.push(
      0, -.02, 0,
      dx * len * .42 - sx * .09, arch, dz * len * .42 - sz * .09,
      dx * len * .42 + sx * .09, arch, dz * len * .42 + sz * .09,
      dx * len * .78 - sx * .05, arch * .78, dz * len * .78 - sz * .05,
      dx * len, .06, dz * len,
    )
    indices.push(
      base, base + 1, base + 2,
      base + 1, base + 3, base + 2,
      base + 3, base + 4, base + 2,
    )
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  sharedFernGeo = geo
  return geo
}

let sharedFlowerGeo: BufferGeometry | undefined
function flowerGeometry() {
  if (sharedFlowerGeo) return sharedFlowerGeo
  // Three cupped, five-petal blooms. The stem and pollen retain their
  // own colours while petals take the tint of the surrounding patch.
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  function vertex(x: number,y: number,z: number,tint: number) {
    positions.push(x,y,z)
    const c = new Color(tint)
    colors.push(c.r,c.g,c.b)
    return positions.length / 3 - 1
  }
  for (const [x,y,z,r] of [[0,.59,0,.236],[-.28,.46,.14,.19],[.24,.38,-.18,.205]]) {
    const base = vertex(-.018,0,0,0x23713d)
    vertex(.018,0,0,0x23713d)
    vertex(x+.015,y,z,0x61a447)
    vertex(x-.015,y,z,0x61a447)
    indices.push(base,base+1,base+2,base,base+2,base+3)
    const heart = vertex(x,y+.09,z,0xffcf32)
    for (let j = 0; j < 5; j++) {
      const a = j*Math.PI*.4 + y*7, dx = Math.cos(a)*r, dz = Math.sin(a)*r
      const petal = (t: number,w: number,h: number,c = 0xffffff) =>
        vertex(x+dx*t-dz*w,y+r*h+dz*t*.24,z+dz*t+dx*w,c)
      const start = petal(0,0,0)
      petal(.66,-.46,.21)
      petal(1,-.23,.32)
      petal(1,.23,.36)
      petal(.66,.46,.17)
      petal(.64,0,.12)
      for (let k=0;k<5;k++) indices.push(start+5,start+(k+1)%5,start+k)
      const core = petal(.22,-.16,.075,0xffa819)
      petal(.22,.16,.075,0xffbf21)
      indices.push(heart,core+1,core)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  sharedFlowerGeo = geo
  return geo
}

let sharedBushCardGeo: BufferGeometry | undefined
function bushCardGeometry() {
  if (sharedBushCardGeo) return sharedBushCardGeo
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array([
    0, -.12, .005,
    -.105, 0, .022,
    0, .145, -.005,
    .105, 0, .022,
  ]), 3))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.computeVertexNormals()
  sharedBushCardGeo = geo
  return geo
}

// Smooth patchy spatial noise in [0, 1] so ground cover forms organic drifts
// with bare sand, bare turf and paths in between.
export function patchDensity(x: number, z: number) {
  const n = .5
    + .28 * Math.sin(x * .27 + Math.cos(z * .21) * 1.4)
    + .22 * Math.cos(z * .31 - Math.sin(x * .19) * 1.2)
  return Math.max(0, Math.min(1, n))
}

export class GroundCoverBuilder {
  readonly grass = new GrassTuftBuilder()
  private ferns: { matrix: Matrix4; color: number }[] = []
  private flowers: { matrix: Matrix4; color: number }[] = []
  private cores: { matrix: Matrix4; color: number }[] = []
  private bushCards: { matrix: Matrix4; color: number }[] = []
  private readonly low: boolean
  private readonly pos = new Vector3()
  private readonly quat = new Quaternion()
  private readonly scl = new Vector3()
  private readonly euler = new Euler(0, 0, 0, 'YXZ')
  private readonly up = new Vector3(0, 1, 0)
  private readonly outward = new Vector3()
  private readonly align = new Quaternion()
  private readonly tint = new Color()

  constructor(low = typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4) {
    this.low = low
  }

  fern(at: Point, scale: number, random: () => number) {
    this.pos.set(at[0], at[1], at[2])
    this.euler.set((random() - .5) * .16, random() * Math.PI * 2, (random() - .5) * .16)
    this.quat.setFromEuler(this.euler)
    const s = scale * (.85 + .35 * random())
    this.scl.set(s, s * (.85 + .3 * random()), s)
    const matrix = new Matrix4().compose(this.pos, this.quat, this.scl)
    this.tint.setHex(fernPalette[Math.floor(random() * fernPalette.length)]).multiplyScalar(.88 + .2 * random())
    this.ferns.push({ matrix, color: this.tint.getHex() })
  }

  flower(at: Point, scale: number, random: () => number) {
    this.pos.set(at[0], at[1], at[2])
    this.euler.set((random() - .5) * .15, random() * Math.PI * 2, (random() - .5) * .15)
    this.quat.setFromEuler(this.euler)
    const s = scale * (.85 + .35 * random())
    this.scl.set(s, s, s)
    const matrix = new Matrix4().compose(this.pos, this.quat, this.scl)
    this.tint.setHex(flowerHeadPalette[Math.floor(random() * flowerHeadPalette.length)])
    this.flowers.push({ matrix, color: this.tint.getHex() })
  }

  bush(at: Point, scale: number, paletteIndex: number, random: () => number) {
    const [x, y, z] = at
    const lobes = 2 + Math.floor(random() * 2)
    const primary = bushPalette[Math.abs(paletteIndex) % bushPalette.length]
    const secondary = bushPalette[Math.abs(paletteIndex + 1) % bushPalette.length]
    const cardsPerLobe = this.low ? 32 : 58
    const golden = Math.PI * (3 - Math.sqrt(5))

    for (let l = 0; l < lobes; l++) {
      const a = l * 2.25 + random() * .8
      const dist = l === 0 ? 0 : scale * (.34 + random() * .16)
      const r = scale * (l === 0 ? .58 : .42 + random() * .10)
      const cx = x + Math.cos(a) * dist
      const cy = y + r * (.54 + (l === 0 ? .10 : 0))
      const cz = z + Math.sin(a) * dist

      // A dark inner mass grounds the outer sprays of leaves.
      this.cores.push({
        matrix: new Matrix4().makeScale(r*.89,r*.79,r*.86).setPosition(cx,cy,cz),
        color: this.tint.setHex(primary).multiplyScalar(.56).getHex(),
      })
      if (paletteIndex % 3 !== 2 && l < 2) {
        const bloom = flowerHeadPalette[Math.abs(paletteIndex) % flowerHeadPalette.length]
        for (let j=0;j<3;j++) {
          const angle = a + j*2.4
          const size = Math.min(1.32,r * (1.48 + j*.17))
          const matrix = new Matrix4().makeRotationY(angle).scale(this.scl.setScalar(size))
          matrix.setPosition(cx + .53*r*Math.cos(angle),cy+.15*r,cz+.53*r*Math.sin(angle))
          this.flowers.push({matrix,color:bloom})
        }
      }

      for (let i = 0; i < cardsPerLobe; i++) {
        const t = (i + .5) / cardsPerLobe
        const ny = 1 - 2 * t
        if (ny < -.45) continue
        const ring = Math.sqrt(Math.max(0, 1 - ny * ny))
        const theta = golden * i + (random() - .5) * .35
        const nx = Math.cos(theta) * ring
        const nz = Math.sin(theta) * ring
        const shell = .56 + .42 * random()
        this.pos.set(cx + nx * r * 1.1 * shell, cy + ny * r * .86 * shell, cz + nz * r * 1.08 * shell)
        this.outward.set(nx, ny, nz).normalize()
        this.align.setFromUnitVectors(this.up, this.outward)
        this.euler.set((random() - .5) * .75, random() * Math.PI * 2, (random() - .5) * .7)
        this.quat.setFromEuler(this.euler).premultiply(this.align)
        const cs = Math.max(.42, r * (1.48 + .69 * random()))
        this.scl.setScalar(cs)
        const matrix = new Matrix4().compose(this.pos, this.quat, this.scl)
        this.tint.setHex(random() < .62 ? primary : secondary)
        const shade = (.65 + .42 * Math.max(0, ny * .6 + .4)) * (.68 + .32 * shell)
        this.tint.multiplyScalar(shade)
        this.bushCards.push({ matrix, color: this.tint.getHex() })
      }
    }
  }

  get count() {
    return this.grass.count + this.ferns.length + this.flowers.length + this.bushCards.length
  }

  build(name: string, wind: WindUniform, shadows = true) {
    const group = new Group()
    group.name = name

    if (this.grass.count) {
      group.add(this.grass.build(name + ' · spiky grass', wind, shadows))
    }

    const buildPart = (
      partName: string,
      geo: BufferGeometry,
      items: { matrix: Matrix4; color: number }[],
      swayAmp: number,
      castShadow: boolean,
    ) => {
      if (!items.length) return
      const blooms = geo === sharedFlowerGeo
      const mat = new MeshStandardMaterial({ roughness: .82, flatShading: true, side: DoubleSide, vertexColors: blooms })
      const animate: MeshStandardMaterial['onBeforeCompile'] = shader => {
        if (blooms) shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
          // Only the white petal vertices inherit the instance tint.
          if (color.b < .99) vColor.rgb = color;`)
        shader.uniforms.coverWind = wind
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float coverWind;')
          .replace('#include <begin_vertex>', `
            #include <begin_vertex>
            vec4 pivot = vec4(0., 0., 0., 1.);
            #ifdef USE_INSTANCING
              pivot = instanceMatrix * pivot;
            #endif
            pivot = modelMatrix * pivot;
            float tip = smoothstep(.0, .44, position.y);
            float phase = coverWind * 1.34 - dot(pivot.xz,vec2(${coastWind.x},${coastWind.z}))*.39;
            float gust = .78*sin(phase) + .22*sin(phase*2.2);
            vec3 bend = vec3(${coastWind.x},.09,${coastWind.z}) * tip * gust * ${swayAmp.toFixed(3)};
            transformed += transpose(mat3(instanceMatrix)) * bend / dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
          `)
      }
      mat.onBeforeCompile = animate
      mat.customProgramCacheKey = () => 'cover/' + swayAmp
      const mesh = new InstancedMesh(geo, mat, items.length)
      // Include gust displacement and the non-uniform vertical fern scale.
      if (blooms || geo === sharedFernGeo) mesh.userData.windPadding = swayAmp * 1.5
      if (castShadow) {
        mesh.customDepthMaterial = new MeshDepthMaterial()
        mesh.customDepthMaterial.onBeforeCompile = animate
        mesh.customDepthMaterial.customProgramCacheKey = mat.customProgramCacheKey
      }
      mesh.name = partName
      mesh.castShadow = castShadow
      mesh.receiveShadow = shadows
      const color = new Color()
      items.forEach((item, i) => {
        mesh.setMatrixAt(i, item.matrix)
        mesh.setColorAt(i, color.setHex(item.color))
      })
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      group.add(mesh)
    }

    buildPart(name + ' · ferns', fernGeometry(), this.ferns, .032, false)
    buildPart(name + ' · flowers', flowerGeometry(), this.flowers, .072, false)
    if (this.cores.length) buildPart(name + ' · shrub cores', new IcosahedronGeometry(1,0),this.cores,.012,shadows)
    buildPart(name + ' · bushes', bushCardGeometry(), this.bushCards, .06, shadows)

    return group
  }
}
