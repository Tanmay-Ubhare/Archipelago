import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, InstancedMesh,
  Matrix4, MeshStandardMaterial, Quaternion, Vector3,
} from 'three'
import { coastWind } from './coastWind'
import type { Point } from './geometry'
import type { WindUniform } from './foliage'

export const oliveGrassPalette = [0x586628, 0x677830, 0x768838, 0x869740, 0x61712d] as const

let sharedTuftGeometry: BufferGeometry | undefined
function grassTuftGeometry() {
  if (sharedTuftGeometry) return sharedTuftGeometry
  // Five crisp splayed blades forming one spiky grass tuft.
  const positions: number[] = []
  const indices: number[] = []
  const blades = [
    { angle: 0, tilt: .32, h: .42, w: .065 },
    { angle: 1.25, tilt: .44, h: .34, w: .058 },
    { angle: 2.52, tilt: .26, h: .46, w: .068 },
    { angle: 3.78, tilt: .40, h: .36, w: .060 },
    { angle: 5.05, tilt: .30, h: .40, w: .062 },
  ]
  for (let i = 0; i < blades.length; i++) {
    const { angle, tilt, h, w } = blades[i]
    const dx = Math.cos(angle), dz = Math.sin(angle)
    const sx = -dz * w, sz = dx * w
    const base = i * 4
    // Root left, root right, mid-spine, pointed tip.
    positions.push(
      dx * .04 - sx, -.03, dz * .04 - sz,
      dx * .04 + sx, -.03, dz * .04 + sz,
      dx * (tilt * .55), h * .52, dz * (tilt * .55),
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
    this.euler.set(tilt, yaw, (random() - .5) * .16)
    this.quat.setFromEuler(this.euler)
    const xz = scale * (.85 + .35 * random())
    const y = scale * (.85 + .45 * random())
    this.scl.set(xz, y, xz)
    const matrix = new Matrix4().compose(this.pos, this.quat, this.scl)
    const hex = oliveGrassPalette[Math.floor(random() * oliveGrassPalette.length)]
    this.tint.setHex(hex).multiplyScalar(.9 + .18 * random())
    this.tufts.push({ matrix, color: this.tint.getHex() })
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
          float sway = smoothstep(0., .45, position.y);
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
