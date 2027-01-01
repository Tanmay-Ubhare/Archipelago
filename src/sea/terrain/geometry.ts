import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry, DoubleSide,
  Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Quaternion, TorusGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Boundaries } from '../navigation/collisions'
import { getRockKitGeometries, limestoneStart } from './rockKit'

export type Point = [number, number, number]
// Scale an assembly in authored site coordinates, keeping its footing fixed.
export function scaleAt([x,y,z]:Point, width:number, height:number, ...parts:Group['children']){
  const assembly=new Group()
  assembly.scale.set(width,height,width)
  assembly.position.set(x*(1-width),y*(1-height),z*(1-width))
  assembly.add(...parts)
  return assembly
}

type Instance = { matrix: Matrix4; color: number }
const up = new Vector3(0, 1, 0)

// Project the rotated rock mesh once. A tallest-axis sphere blocks empty water
// around tall rocks, especially along the two outer headlands.
function rockFootprint(shape: BufferGeometry, matrix: Matrix4): Point[] {
  const vertices = shape.getAttribute('position')
  const p = new Vector3()
  const points: Point[] = []
  for (let i = 0; i < vertices.count; i++) {
    p.fromBufferAttribute(vertices, i).applyMatrix4(matrix)
    points.push([p.x, 0, p.z])
  }
  points.sort((a, b) => a[0] - b[0] || a[2] - b[2])
  // Lower and upper halves of the convex hull, dropping repeated triangle vertices.
  function chain() {
    const out: Point[] = []
    for (const c of points) {
      while (out.length >= 2) {
        const a = out[out.length - 2], b = out[out.length - 1]
        if ((b[0]-a[0]) * (c[2]-a[2]) > (b[2]-a[2]) * (c[0]-a[0])) break
        out.pop()
      }
      out.push(c)
    }
    out.pop()
    return out
  }
  const lower = chain()
  points.reverse()
  return lower.concat(chain())
}

// Static props share one draw call per primitive in each shadow zone.
export class Geometry {
  private boxes: Instance[] = []
  private stones: Instance[] = []
  private rockVariants: Instance[][] = Array.from({ length: 2 * limestoneStart }, () => [])
  private posts: Instance[] = []
  private bevels: Instance[] = []
  private rings: Instance[] = []
  private positions: number[] = []
  private colors: number[] = []
  private surfacePositions: number[] = []
  private surfaceColors: number[] = []
  private surfaceIndices: number[] = []
  private bounds?: Pick<Boundaries, 'outline'>

  constructor(bounds?: Pick<Boundaries, 'outline'>) {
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

  beveledBox(at: Point, dimensions: Point, color: number, rotation: Point = [0, 0, 0]) {
    this.instance(this.bevels, at, dimensions, color, rotation)
  }

  ring(at: Point, scale: Point, color: number, rotation: Point = [0, 0, 0]) {
    this.instance(this.rings, at, scale, color, rotation)
  }

  rock(at: Point, radii: Point, color: number, rotation: Point = [0, 0, 0], variant?: number) {
    if (variant === undefined && Math.max(...radii) < .24) {
      this.instance(this.stones, at, radii, color, rotation)
      return
    }
    const pick = variant !== undefined
      ? ((variant % this.rockVariants.length) + this.rockVariants.length) % this.rockVariants.length
      : Math.abs(Math.round(at[0] * 17 + at[2] * 31 + at[1] * 7)) % 6
    this.instance(this.rockVariants[pick], at, radii, color, rotation)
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

  surface(points: readonly Point[], colors: readonly Color[], indices: readonly number[]) {
    const offset = this.surfacePositions.length / 3
    for (const point of points) this.surfacePositions.push(...point)
    for (const tint of colors) this.surfaceColors.push(tint.r, tint.g, tint.b)
    for (const index of indices) this.surfaceIndices.push(offset + index)
  }

  build(name: string, shadows: boolean, roughness = 0.8, bevelGeometry?: BufferGeometry, postSides=10) {
    const group = new Group()
    group.name = name
    const material = new MeshStandardMaterial({ roughness, flatShading: true })
    function batch(items: Instance[], shape: BufferGeometry) {
      const mesh = new InstancedMesh(shape, material, items.length)
      items.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, new Color(color))
      })
      mesh.userData.staticInstances = true
      mesh.castShadow = mesh.receiveShadow = shadows
      group.add(mesh)
    }
    if (this.boxes.length) batch(this.boxes, new BoxGeometry())
    if (this.bevels.length) batch(this.bevels, bevelGeometry ?? new RoundedBoxGeometry(1, 1, 1, 1, .035))
    if (this.rings.length) batch(this.rings, new TorusGeometry(1, .115, 6, 18))
    if (this.stones.length) {
      const shape = new DodecahedronGeometry(1)
      batch(this.stones, shape)
      if (this.bounds) for (const stone of this.stones) {
        const y = stone.matrix.elements[13]
        if (y >= 0 && y < 1) this.bounds.outline(rockFootprint(shape, stone.matrix))
      }
    }
    const kit = getRockKitGeometries()
    const limestone = this.rockVariants.slice(limestoneStart).some(items => items.length)
      ? new MeshStandardMaterial({ roughness: .92, vertexColors: true, flatShading: true }) : material
    this.rockVariants.forEach((items, idx) => {
      if (!items.length) return
      const shape = kit[idx]
      const mesh = new InstancedMesh(shape, shape.hasAttribute('color') ? limestone : material, items.length)
      items.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, new Color(color))
      })
      mesh.castShadow = mesh.receiveShadow = shadows
      mesh.userData.staticInstances = true
      mesh.userData.isRock = true
      group.add(mesh)
      if (this.bounds) for (const stone of items) {
        const y = stone.matrix.elements[13]
        if (y > -.5 && y < 1) this.bounds.outline(rockFootprint(shape, stone.matrix))
      }
    })
    if (this.posts.length) batch(this.posts, new CylinderGeometry(1, 1, 1, postSides))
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
    if (this.surfaceIndices.length) {
      const shape = new BufferGeometry()
      shape.setAttribute('position', new Float32BufferAttribute(this.surfacePositions, 3))
      shape.setAttribute('color', new Float32BufferAttribute(this.surfaceColors, 3))
      shape.setIndex(this.surfaceIndices)
      shape.computeVertexNormals()
      const mesh = new Mesh(shape, new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, roughness }))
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
