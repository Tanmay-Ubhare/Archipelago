import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group,
  InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3,
} from 'three'
import { coastWind } from './coastWind'
import type { Point } from './geometry'
import type { WindUniform } from './foliage'
import { GrassTuftBuilder } from './grass'

const fernPalette = [0x4b6223, 0x5c742b, 0x6c8433, 0x556b28] as const
const flowerHeadPalette = [0xfff0c8, 0xf47a78, 0xf2b138, 0xffd27a] as const
const bushPalette = [0x7a0c28, 0xf47a78, 0xd9a525, 0xe8732a, 0x6b7c32] as const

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
  // Small cluster of 3 angled tiny blossoms on slender stems.
  const positions: number[] = []
  const indices: number[] = []
  const stems = [
    [0, .28, 0, .065],
    [-.09, .22, .07, .055],
    [.08, .24, -.06, .055],
  ] as const
  for (let s = 0; s < stems.length; s++) {
    const [bx, by, bz, r] = stems[s]
    const base = s * 5
    // Inverted tiny pyramid blossom head catching warm light.
    positions.push(
      bx, by - .04, bz,
      bx - r, by + .02, bz - r,
      bx + r, by + .02, bz - r,
      bx + r, by + .02, bz + r,
      bx - r, by + .02, bz + r,
    )
    indices.push(
      base, base + 1, base + 2,
      base, base + 2, base + 3,
      base, base + 3, base + 4,
      base, base + 4, base + 1,
      base + 1, base + 4, base + 3,
      base + 1, base + 3, base + 2,
    )
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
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
        const cs = Math.max(.42, r * (.86 + .32 * random()))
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
      const mat = new MeshStandardMaterial({ roughness: .82, flatShading: true, side: DoubleSide })
      mat.onBeforeCompile = shader => {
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
            float tip = smoothstep(-.05, .30, position.y);
            float gust = sin(coverWind * 1.5 + pivot.x * .6 + pivot.z * .5);
            transformed.x += tip * gust * ${swayAmp.toFixed(3)} * ${coastWind.x};
            transformed.z += tip * gust * ${swayAmp.toFixed(3)} * ${coastWind.z};
          `)
      }
      const mesh = new InstancedMesh(geo, mat, items.length)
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
    buildPart(name + ' · flowers', flowerGeometry(), this.flowers, .024, false)
    buildPart(name + ' · bushes', bushCardGeometry(), this.bushCards, .028, shadows)

    return group
  }
}
