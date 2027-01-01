import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, InstancedMesh,
  Matrix4, MeshStandardMaterial, Quaternion, Vector3,
} from 'three'
import { coastWind } from './coastWind'
import type { Point } from '../terrain/geometry'
import type { WindUniform } from './foliage'

export const oliveGrassPalette = [0x369a53, 0x47ae55, 0x6dc857, 0x85dd67, 0x3c9d59] as const

let sharedTuftGeometry: BufferGeometry | undefined
function grassTuftGeometry() {
  if (sharedTuftGeometry) return sharedTuftGeometry
  // Seven splayed spiky blades of varied heights and angles per clump.
  const positions: number[] = []
  const indices: number[] = []
  const blades = [
    { angle: .05, tilt: .30, h: .48, w: .062 },
    { angle: .95, tilt: .42, h: .34, w: .052 },
    { angle: 1.85, tilt: .26, h: .52, w: .064 },
    { angle: 2.75, tilt: .38, h: .38, w: .056 },
    { angle: 3.65, tilt: .28, h: .45, w: .058 },
    { angle: 4.55, tilt: .44, h: .31, w: .050 },
    { angle: 5.45, tilt: .33, h: .42, w: .056 },
  ]
  for (let i = 0; i < blades.length; i++) {
    const { angle, tilt, h, w } = blades[i]
    const dx = Math.cos(angle), dz = Math.sin(angle)
    const sx = -dz * w, sz = dx * w
    const base = i * 4
    positions.push(
      dx * .03 - sx, -.03, dz * .03 - sz,
      dx * .03 + sx, -.03, dz * .03 + sz,
      dx * (tilt * .54), h * .52, dz * (tilt * .54),
      dx * tilt, h, dz * tilt,
    )
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  sharedTuftGeometry = geometry
  return geometry
}

export class GrassTuftBuilder {
  private tufts: { matrix: Matrix4; color: number }[] = []
  private readonly pos = new Vector3()
  private readonly quat = new Quaternion()
  private readonly scl = new Vector3()
  private readonly euler = new Euler(0, 0, 0, 'YXZ')
  private readonly tint = new Color()

  add(at: Point, scale: number, yaw: number, random: () => number, tilt = 0) {
    this.pos.set(at[0], at[1], at[2])
    this.euler.set(tilt, yaw, (random() - .5) * .18)
    this.quat.setFromEuler(this.euler)
    const xz = scale * (.85 + .38 * random())
    const y = scale * (.86 + .48 * random())
    this.scl.set(xz, y, xz)
    const matrix = new Matrix4().compose(this.pos, this.quat, this.scl)
    const hex = oliveGrassPalette[Math.floor(random() * oliveGrassPalette.length)]
    this.tint.setHex(hex).multiplyScalar(.88 + .22 * random())
    this.tufts.push({ matrix, color: this.tint.getHex() })
  }

  // Add a tight mini-cluster of 2-3 overlapping spiky grass clumps along edges.
  clump(at: Point, scale: number, random: () => number, count = 2) {
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2
      const r = i === 0 ? 0 : .14 + random() * .22
      this.add(
        [at[0] + Math.cos(a) * r, at[1], at[2] + Math.sin(a) * r],
        scale * (i === 0 ? 1 : .76 + random() * .24),
        random() * Math.PI * 2,
        random,
      )
    }
  }

  get count() {
    return this.tufts.length
  }

  build(name: string, wind: WindUniform, receiveShadow = true) {
    const material = new MeshStandardMaterial({
      roughness: .84,
      flatShading: true,
      side: DoubleSide,
    })
    material.onBeforeCompile = shader => {
      shader.uniforms.grassWind = wind
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float grassWind;')
        .replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vec4 root = vec4(0., 0., 0., 1.);
          #ifdef USE_INSTANCING
            root = instanceMatrix * root;
          #endif
          root = modelMatrix * root;
          float sway = smoothstep(0., .52, position.y);
          float gust = sin(grassWind * 1.7 + root.x * .65 + root.z * .52);
          transformed.x += sway * sway * gust * .045 * ${coastWind.x};
          transformed.z += sway * sway * gust * .045 * ${coastWind.z};
        `)
    }
    const mesh = new InstancedMesh(grassTuftGeometry(), material, Math.max(1, this.tufts.length))
    mesh.name = name
    mesh.castShadow = false
    mesh.receiveShadow = receiveShadow
    const color = new Color()
    this.tufts.forEach((tuft, i) => {
      mesh.setMatrixAt(i, tuft.matrix)
      mesh.setColorAt(i, color.setHex(tuft.color))
    })
    mesh.count = this.tufts.length
    mesh.visible = this.tufts.length > 0
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return mesh
  }
}
