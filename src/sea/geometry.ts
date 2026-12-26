import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry, DoubleSide,
  Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Quaternion, Vector3,
} from 'three'
import type { Boundaries } from './collisions'

export type Point = [number, number, number]
type Instance = { matrix: Matrix4; color: number }
const up = new Vector3(0, 1, 0)

// Static props share one draw call per primitive in each shadow zone.
export class Geometry {
  private boxes: Instance[] = []
  private stones: Instance[] = []
  private posts: Instance[] = []
  private positions: number[] = []
  private colors: number[] = []
  private bounds?: Boundaries

  constructor(bounds?: Boundaries) {
    this.bounds = bounds
  }

  private instance(batch: Instance[], at: Point, size: Point, color: number, rotation: Point) {
    const orientation = new Quaternion().setFromEuler(new Euler(...rotation, 'YXZ'))
    const matrix = new Matrix4().compose(new Vector3(...at), orientation, new Vector3(...size))
    batch.push({ matrix, color })
  }

  box(at: Point, dimensions: Point, color: number, rotation: Point = [0, 0, 0]) {
    this.instance(this.boxes, at, dimensions, color, rotation)
  }

  rock(at: Point, radii: Point, color: number, rotation: Point = [0, 0, 0]) {
    this.instance(this.stones, at, radii, color, rotation)
    // Only shoreline rocks reach the launch. Exclude shrubs and distant mountains.
    if (at[1] >= 0 && at[1] < 1) this.bounds?.circle(at[0], at[2], Math.max(...radii))
  }

  post(start: Point, end: Point, radius: number, color: number) {
    const a = new Vector3(...start)
    const b = new Vector3(...end)
    const scale = new Vector3(radius, a.distanceTo(b), radius)
    const rotation = new Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())
    const matrix = new Matrix4().compose(a.lerp(b, 0.5), rotation, scale)
    this.posts.push({ matrix, color })
  }

  face(color: number, a: Point, b: Point, c: Point, d?: Point) {
    const tint = new Color(color)
    for (const point of d ? [a, b, c, a, c, d] : [a, b, c]) {
      this.positions.push(...point)
      this.colors.push(tint.r, tint.g, tint.b)
    }
  }

  build(name: string, shadows: boolean, roughness = 0.8) {
    const group = new Group()
    group.name = name
    const material = new MeshStandardMaterial({ roughness, flatShading: true })
    function batch(items: Instance[], shape: BufferGeometry) {
      const mesh = new InstancedMesh(shape, material, items.length)
      items.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, new Color(color))
      })
      mesh.castShadow = mesh.receiveShadow = shadows
      group.add(mesh)
    }
    if (this.boxes.length) batch(this.boxes, new BoxGeometry())
    if (this.stones.length) batch(this.stones, new DodecahedronGeometry(1))
    if (this.posts.length) batch(this.posts, new CylinderGeometry(1, 1, 1, 10))
    if (this.positions.length) {
      const shape = new BufferGeometry()
      shape.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
      shape.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
      shape.computeVertexNormals()
      const mesh = new Mesh(shape, new MeshStandardMaterial({
        side: DoubleSide, vertexColors: true, flatShading: true, roughness,
      }))
      mesh.castShadow = mesh.receiveShadow = shadows
      group.add(mesh)
    }
    return group
  }
}

// Local reproducible placement, independent of rendering order.
export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
