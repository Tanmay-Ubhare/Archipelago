import {
  Box3, BufferGeometry, DataTexture, Sphere, Vector3, DataUtils, HalfFloatType, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  DynamicDrawUsage, Frustum, Matrix4, NoColorSpace, PlaneGeometry, RedFormat, RepeatWrapping, type Mesh,
} from 'three'
import { randomSequence } from '../terrain/geometry'
import { landmarks } from '../world/geography'
import { radius } from '../world/world'
export { radius } from '../world/world'

export type Coast = {
  x: number; z: number; rx: number; rz: number; height: number
  outline?: readonly (readonly [number, number])[]
}

// World X and Z increase with U and V. Keep the signed metres in half floats
// so linear filtering resolves narrow foam without quantised contours.
export const region = { x: -320, z: -208, width: 480, depth: 304 }
const density = 4
const width = region.width * density
const height = region.depth * density
export const bedProfile = { toe: .18, beachSlope: .24, shelfEdge: 6, offshoreSlope: .14 }

export function bakeShore(coasts: Coast[]) {
  const distance = new Float32Array(width * height).fill(24)
  const land = new Uint8Array(distance.length)
  for (const coast of coasts) {
    const outline = coast.outline ?? Array.from({ length: 48 }, (_, i) => {
      const a = i * Math.PI / 24
      const r = radius(a, coast.x)
      return [coast.x + coast.rx * r * Math.cos(a), coast.z + coast.rz * r * Math.sin(a)]
    })
    const ring = outline.map(([x, z]) => ({
      x: (x - region.x) * density - .5, z: (z - region.z) * density - .5,
    }))
    const crossings: number[][] = Array.from({ length: height }, () => [])
    // Exact segment distances in a one-metre strip, including concave bays.
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length]
      const dx = q.x - p.x, dz = q.z - p.z
      const inv = 1 / (dx * dx + dz * dz)
      const left = Math.max(0, Math.ceil(Math.min(p.x, q.x) - density))
      const right = Math.min(width - 1, Math.floor(Math.max(p.x, q.x) + density))
      const top = Math.max(0, Math.ceil(Math.min(p.z, q.z) - density))
      const bottom = Math.min(height - 1, Math.floor(Math.max(p.z, q.z) + density))
      for (let j = top; j <= bottom; j++) {
        const v = j - p.z
        if ((j < p.z) !== (j < q.z)) crossings[j].push(p.x + v * dx / dz)
        for (let i = left; i <= right; i++) {
          const u = i - p.x
          const t = Math.max(0, Math.min(1, (u * dx + v * dz) * inv))
          const n = j * width + i
          distance[n] = Math.min(distance[n], Math.hypot(u - t * dx, v - t * dz) / density)
        }
      }
    })
    crossings.forEach((xs, j) => {
      xs.sort((a, b) => a - b)
      for (let i = 1; i < xs.length; i += 2) {
        land.fill(1, j * width + Math.max(0, Math.ceil(xs[i - 1])),
          j * width + Math.min(width, Math.ceil(xs[i])))
      }
    })
  }
  // Two chamfer sweeps extend the colour gradient offshore in linear time.
  const step = 1 / density, diagonal = Math.SQRT2 * step
  for (const direction of [1, -1]) {
    const row = width * direction
    for (let j = 1; j < height; j++) {
      let n = direction > 0 ? j * width : (height - j) * width - 1
      for (let i = 0; i < width; i++, n += direction) {
        let d = Math.min(distance[n], distance[n - row] + step)
        if (i) d = Math.min(d, distance[n - direction] + step, distance[n - row - direction] + diagonal)
        if (i + 1 < width) d = Math.min(d, distance[n - row + direction] + diagonal)
        distance[n] = d
      }
    }
  }
  const data = new Uint16Array(distance.length)
  for (let i = 0; i < data.length; i++) {
    // A texel centre can coincide exactly with a second, overlapping
    // coastline. Preserve the union's sign even if half floats flush
    // subnormals to zero. Keep distances relative to each authored rim.
    const metres = Math.max(distance[i], 2 ** -14)
    data[i] = DataUtils.toHalfFloat(land[i] ? -metres : metres)
  }
  const texture = new DataTexture(data, width, height, RedFormat, HalfFloatType)
  texture.colorSpace = NoColorSpace
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

// A static submerged slope. Only index cells close enough to see through the surface.
export function seabed(mask: DataTexture) {
  const data = mask.image.data!
  const points: number[] = [], indices: number[] = []
  const tiles = new Map<number, number[]>()
  const stride = width / density
  for (let j = 0; j < height; j += density) {
    for (let i = 0; i < width; i += density) {
      const x = region.x + (i + 0.5) / density, z = region.z + (j + 0.5) / density
      const d = DataUtils.fromHalfFloat(data[j * width + i])
      const relief = Math.sin(x * 1.7 + z) * Math.cos(z * 1.2 - x * 0.4)
      const n = points.length / 3
      const offshore = Math.max(0, d)
      const depth = bedProfile.toe + offshore * (bedProfile.beachSlope + .026 * relief) +
        Math.max(0, offshore - bedProfile.shelfEdge) * bedProfile.offshoreSlope
      const u=(x-landmarks.ruins.anchor.x)/16, v=(z-landmarks.ruins.anchor.z)/15
      const atoll=Math.hypot(x-landmarks.atoll.anchor.x,z-landmarks.atoll.anchor.z)/17
      const shelf=Math.min(1,Math.max(0,(1.22-Math.min(atoll,Math.sqrt(u*u+v*v)))/.37))
      const lagoonDepth=Math.min(depth,1.29+.15*relief)
      // Dredged channel under the submarine and the patrol launch.
      const naval=Math.max(Math.abs(x-landmarks.base.anchor.x)/4.3,Math.abs(z-landmarks.base.anchor.z-7.6)/10.6)
      const cut=Math.min(1,Math.max(0,(1-naval)*4))*Math.min(1,offshore)
      points.push(x, -Math.max(depth+(lagoonDepth-depth)*shelf,cut*2.34), z)
      // Extend beyond the translucent band so oblique rays cannot expose
      // the edge of the bed where the surface still has some transmission.
      if (i && j && d < 23 && d > -4) {
        const id = Math.floor(i / (48*density)) + 32*Math.floor(j / (48*density))
        let tile = tiles.get(id)
        if (!tile) tiles.set(id, tile = [])
        tile.push(n - stride - 1, n - 1, n, n - stride - 1, n, n - stride)
      }
    }
  }
  for (const tile of tiles.values()) for (const index of tile) indices.push(index)
  const deep = points.length / 3
  for (const [fx, fz] of [[-450, -450], [-450, 450], [450, 450], [450, -450]] as const) {
    points.push(fx, -8.2, fz)
  }
  indices.push(deep, deep + 1, deep + 2, deep, deep + 2, deep + 3)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // Share smooth normals and positions across tile boundaries. Only the
  // index ranges differ, so the GPU uploads the vertex arrays once.
  const vertex = new Vector3()
  let start = 0
  function section(count: number) {
    const part = new BufferGeometry()
    part.attributes = geometry.attributes
    part.setIndex(geometry.index)
    part.setDrawRange(start, count)
    const box = new Box3()
    for (let i = start; i < start + count; i++) {
      box.expandByPoint(vertex.fromBufferAttribute(geometry.attributes.position, indices[i]))
    }
    part.boundingSphere = box.getBoundingSphere(new Sphere())
    start += count
    return part
  }
  const banks = Array.from(tiles.values(), tile => section(tile.length))
  return { floor: section(6), banks }
}

// One shared index buffer across the near grid and its expanding outer bands.
// The grid expands exponentially at the horizon, so use actual vertex
// coordinates, not a uniform world-space tile size. Keep one transparent
// draw and the original triangle order where waves overlap at grazing angles.
export function clipWaterGrid(water: Mesh<PlaneGeometry>, displacement: number) {
  const geometry = water.geometry
  const { widthSegments: cols, heightSegments: rows } = geometry.parameters
  const position = geometry.getAttribute('position')
  const index = geometry.index!.setUsage(DynamicDrawUsage)
  const source = index.array.slice()
  const frustum = new Frustum(), projection = new Matrix4(), last = new Matrix4()
  const tile = 10
  const bands: { row: number; end: number; boxes: Box3[]; left: number; right: number }[] = []
  for (let row = 0; row < rows; row += tile) {
    const end = Math.min(row + tile, rows)
    const boxes: Box3[] = []
    for (let col = 0; col < cols; col += tile) {
      const a = row*(cols+1)+col, b = end*(cols+1)+Math.min(col+tile,cols)
      boxes.push(new Box3(
        new Vector3(position.getX(a),-displacement,position.getZ(a)),
        new Vector3(position.getX(b), displacement,position.getZ(b)),
      ))
    }
    bands.push({row,end,boxes,left:0,right:cols})
  }
  water.onBeforeRender = (_renderer,_scene,camera) => {
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(water.matrixWorld)
    if (last.equals(projection)) return
    last.copy(projection)
    frustum.setFromProjectionMatrix(projection)
    let changed = false
    for (const band of bands) {
      const boxes = band.boxes
      let start = 0, end = boxes.length
      while (start < end && !frustum.intersectsBox(boxes[start])) start++
      while (end > start && !frustum.intersectsBox(boxes[end-1])) end--
      const left = Math.min(cols,start*tile), right = Math.min(cols,end*tile)
      if (band.left !== left || band.right !== right) changed = true
      band.left = left
      band.right = right
    }
    if (!changed) return
    let count = 0
    for (const {row,end,left,right} of bands) {
      if (right === left) continue
      for (let r = row; r < end; r++) {
        const base = r*cols*6
        index.array.set(source.subarray(base+left*6,base+right*6),count)
        count += (right-left)*6
      }
    }
    geometry.setDrawRange(0,count)
    if (count) {
      index.clearUpdateRanges()
      index.addUpdateRange(0,count)
      index.needsUpdate = true
    }
  }
}

export function surfaceGrid(low: boolean) {
  const cell = low ? 1 : 0.5
  // Keep metre spacing through the second buoy gate before expanding into fog.
  const segments = 64 / cell + 2 * (24 + 12)
  const geometry = new PlaneGeometry(segments * cell, segments * cell, segments, segments)
  const p = geometry.getAttribute('position')
  function expand(v: number) {
    const band = (Math.abs(v) - 32) / cell
    if (band <= 0) return v
    return Math.sign(v) * (band <= 24 ? 32 + band : 56 + 2 ** ((band - 24) * 0.75) - 1)
  }
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, expand(p.getX(i)), 0, -expand(p.getY(i)))
    geometry.getAttribute('normal').setXYZ(i, 0, 1, 0)
  }
  return { geometry, cell }
}

// Bake a seamless height field and its slopes once. Alpha stores the distance
// between the two closest jittered cells for refracted light on the sand.
export function rippleMap() {
  const size = 256, cells = 16
  const random = randomSequence(7301)
  const field = Float32Array.from({ length: size * size }, random)
  const data = new Uint8Array(size * size * 4)
  const wrap = (x: number, y: number) => (x & 255) + (y & 255) * size
  const smooth = (x: number) => x * x * (3 - 2 * x)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  function noise(x: number, y: number, period: number) {
    const i = Math.floor(x), j = Math.floor(y)
    const u = smooth(x - i), v = smooth(y - j)
    const left = i % period, right = (i + 1) % period
    const top = j % period * size, bottom = (j + 1) % period * size
    return mix(mix(field[top + left], field[top + right], u),
      mix(field[bottom + left], field[bottom + right], u), v)
  }
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = i * cells / size, y = j * cells / size
      const k = 4 * wrap(i, j)
      data[k + 2] = 255 * (0.62 * noise(x, y, 16) + 0.26 * noise(2 * x, 2 * y, 32)
        + 0.12 * noise(4 * x, 4 * y, 64))
      let first = 4, second = 4
      for (let b = Math.floor(y) - 1; b <= Math.floor(y) + 1; b++) {
        for (let a = Math.floor(x) - 1; a <= Math.floor(x) + 1; a++) {
          const n = (a & 15) + (b & 15) * cells
          const d = (a + field[n] - x) ** 2 + (b + field[n + 256] - y) ** 2
          second = Math.min(second, Math.max(first, d))
          first = Math.min(first, d)
        }
      }
      data[k + 3] = 255 * Math.min(1, Math.sqrt(second) - Math.sqrt(first))
    }
  }
  const slope = (a: number, b: number) => Math.max(0, Math.min(255, 128 + 4 * (data[a * 4 + 2] - data[b * 4 + 2])))
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = 4 * wrap(i, j)
      data[k] = slope(wrap(i - 1, j), wrap(i + 1, j))
      data[k + 1] = slope(wrap(i, j - 1), wrap(i, j + 1))
    }
  }
  const texture = new DataTexture(data, size, size)
  texture.colorSpace = NoColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
