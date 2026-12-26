import {
  BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Euler,
  Float32BufferAttribute, Group, Matrix3, Matrix4, Mesh, MeshStandardMaterial,
  Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Point = [number, number, number]
export const ivory = 0xfff9ed
export const orange = 0xe55b20
export const graphite = 0x21313b
export const chrome = 0xe1e8e5
export const walnut = 0x764028
export const brass = 0xe5ac59

const finishes = {
  enamel: { roughness: 0.35 },
  timber: { roughness: 0.54 },
  steel: { roughness: 0.26, metalness: 0.53 },
  rubber: { roughness: 0.86 },
  leather: { roughness: 0.68 },
  glass: { roughness: 0.16, transparent: true, opacity: 0.6, depthWrite: false, side: DoubleSide },
}
type Finish = keyof typeof finishes

export function group(name: string, position: Point = [0, 0, 0]) {
  const node = new Group()
  node.name = name
  node.position.set(...position)
  return node
}

// Shared tooling only lives during assembly. Each rigid part is baked down
// to one indexed mesh per finish, with colour variation stored per vertex.
export class Workshop {
  cylinder = new CylinderGeometry(1, 1, 1, 12)
  sphere = new SphereGeometry(1, 12, 8)
  boxes = new Map<string, RoundedBoxGeometry>()
  rings = new Map<string, TorusGeometry>()
  materials = new Map<Finish, MeshStandardMaterial>()

  material(finish: Finish) {
    if (!this.materials.has(finish)) {
      const material = new MeshStandardMaterial({ vertexColors: true, ...finishes[finish] })
      material.name = finish
      this.materials.set(finish, material)
    }
    return this.materials.get(finish)!
  }
}

type Batch = { positions: number[]; normals: number[]; colors: number[]; indices: number[] }
const up = new Vector3(0, 1, 0)
const identity: Point = [0, 0, 0]

export class Parts {
  private batches = new Map<Finish, Batch>()
  private shop: Workshop

  constructor(shop: Workshop) {
    this.shop = shop
  }

  add(shape: BufferGeometry, color: number, finish: Finish, at: Point = identity,
      rotation: Point | Quaternion = identity, size: Point = [1, 1, 1]) {
    const batch: Batch = this.batches.get(finish) ?? { positions: [], normals: [], colors: [], indices: [] }
    this.batches.set(finish, batch)
    const q = rotation instanceof Quaternion ? rotation : new Quaternion().setFromEuler(new Euler(...rotation))
    const transform = new Matrix4().compose(new Vector3(...at), q, new Vector3(...size))
    const normals = new Matrix3().getNormalMatrix(transform)
    const tint = new Color(color)
    const point = new Vector3()
    const base = batch.positions.length / 3
    const { position, normal } = shape.attributes
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(transform)
      batch.positions.push(point.x, point.y, point.z)
      point.fromBufferAttribute(normal, i).applyNormalMatrix(normals)
      batch.normals.push(point.x, point.y, point.z)
      batch.colors.push(tint.r, tint.g, tint.b)
    }
    const index = shape.index
    for (let i = 0; i < (index?.count ?? position.count); i++) {
      batch.indices.push(base + (index ? index.getX(i) : i))
    }
  }

  block(at: Point, size: Point, bevel: number, color: number, finish: Finish, rotation: Point = identity) {
    const key = size.join(',') + '/' + bevel
    const cache = this.shop.boxes
    if (!cache.has(key)) cache.set(key, new RoundedBoxGeometry(...size, 1, bevel))
    this.add(cache.get(key)!, color, finish, at, rotation)
  }

  oval(at: Point, radii: Point, color: number, finish: Finish, rotation: Point = identity) {
    this.add(this.shop.sphere, color, finish, at, rotation, radii)
  }

  rod(from: Point, to: Point, radius: number, color = chrome, finish: Finish = 'steel') {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const length = a.distanceTo(b)
    const rotation = new Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())
    this.add(this.shop.cylinder, color, finish, a.lerp(b, 0.5).toArray(),
      rotation, [radius, length, radius])
  }

  panel(points: Point[], color: number, finish: Finish) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(points.flat(), 3))
    const indices: number[] = []
    for (let i = 2; i < points.length; i++) indices.push(0, i - 1, i)
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    this.add(geometry, color, finish)
  }

  tube(path: Point[], radius: number, color = chrome, finish: Finish = 'steel', steps = path.length * 2) {
    const curve = new CatmullRomCurve3(path.map(p => new Vector3(...p)))
    this.add(new TubeGeometry(curve, steps, radius, 7), color, finish)
  }

  ring(at: Point, radius: number, thickness: number, color: number, finish: Finish,
      rotation: Point = identity) {
    const key = radius + '/' + thickness
    const cache = this.shop.rings
    if (!cache.has(key)) cache.set(key, new TorusGeometry(radius, thickness, 7, 24))
    this.add(cache.get(key)!, color, finish, at, rotation)
  }

  // Sweep between two contours. Face winding follows across × along.
  strip(a: Point[], b: Point[], color: number, finish: Finish) {
    const geometry = new BufferGeometry()
    const vertices = a.flatMap((p, i) => [...p, ...b[i]])
    const indices: number[] = []
    for (let i = 0; i < a.length - 1; i++) {
      const j = i * 2
      indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
    geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    this.add(geometry, color, finish)
  }

  build(name: string, at?: Point) {
    const node = group(name, at)
    for (const [finish, data] of this.batches) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new Float32BufferAttribute(data.positions, 3))
      geometry.setAttribute('normal', new Float32BufferAttribute(data.normals, 3))
      geometry.setAttribute('color', new Float32BufferAttribute(data.colors, 3))
      geometry.setIndex(data.indices)
      const mesh = new Mesh(geometry, this.shop.material(finish))
      mesh.name = name + ' ' + finish
      mesh.castShadow = mesh.receiveShadow = finish !== 'glass'
      node.add(mesh)
    }
    return node
  }
}
