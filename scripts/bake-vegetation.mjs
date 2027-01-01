import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const source = new URL('../asset-sources/vegetation/', import.meta.url)
const output = new URL('../src/assets/vegetation/', import.meta.url)
await mkdir(output, { recursive: true })

function connectedParts(position) {
  const roots = Array.from({ length: position.length / 9 }, (_, i) => i)
  const find = i => {
    while (roots[i] !== i) i = roots[i] = roots[roots[i]]
    return i
  }
  const seen = new Map()
  for (let i = 0; i < roots.length; i++) {
    for (let j = i * 9; j < i * 9 + 9; j += 3) {
      const key = [j, j + 1, j + 2].map(k => Math.round(position[k] * 1e5)).join(',')
      if (seen.has(key)) roots[find(i)] = find(seen.get(key))
      else seen.set(key, i)
    }
  }
  const parts = new Map()
  for (let i = 0; i < roots.length; i++) {
    const root = find(i)
    const part = parts.get(root) ?? []
    part.push(i)
    parts.set(root, part)
  }
  return [...parts.values()]
}

// The six palm exports have a separate 95-triangle display mound.
function palmDisplayBase(parts, position) {
  const base = parts.find(part => part.length === 95 &&
    part.every(i => [1, 4, 7].every(j => position[i * 9 + j] >= -.001 && position[i * 9 + j] < .17)))
  if (!base) throw new Error('Palm display base changed in the source model')
  return base
}

// Thin disconnected leaflets at a distance. Keep connected stems, root fans,
// long fronds, the canopy outline and all near-model geometry.
function distantLeaflets(parts, position, bounds) {
  const [width, height, depth] = bounds.max.map((max, axis) => max - bounds.min[axis])
  const minor = Math.max(width, depth) * .23
  const candidates = []
  for (const part of parts) {
    if (part.length > 64) continue
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
    for (const triangle of part) {
      for (let j = triangle * 9; j < triangle * 9 + 9; j++) {
        const axis = j % 3
        lo[axis] = Math.min(lo[axis], position[j])
        hi[axis] = Math.max(hi[axis], position[j])
      }
    }
    if (lo[1] < bounds.min[1] + .18 * height || hi[1] > bounds.max[1] - height * .04 ||
        hi[0] - lo[0] > minor || hi[2] - lo[2] > minor || hi[1] - lo[1] > height * .18) continue
    const first = part[0]
    const hash = Math.imul(first + 517, 2246822519) >>> 0
    if (hash % 7 >= 2) candidates.push(...part)
  }
  return candidates.length > position.length / 9 * .13 ? new Set(candidates) : new Set()
}

function glb(document, data) {
  const json = Buffer.from(JSON.stringify(document))
  const jsonLength = Math.ceil(json.length / 4) * 4
  const binLength = Math.ceil(data.length / 4) * 4
  const bytes = Buffer.alloc(28 + jsonLength + binLength)
  bytes.write('glTF')
  bytes.writeUInt32LE(2, 4)
  bytes.writeUInt32LE(bytes.length, 8)
  bytes.writeUInt32LE(jsonLength, 12)
  bytes.write('JSON', 16)
  bytes.fill(0x20, 20, 20 + jsonLength)
  json.copy(bytes, 20)
  bytes.writeUInt32LE(binLength, 20 + jsonLength)
  bytes.write('BIN\0', 24 + jsonLength)
  data.copy(bytes, 28 + jsonLength)
  return bytes
}

let sourceBytes = 0
let runtimeBytes = 0
for (const name of (await readdir(source)).filter(name => name.endsWith('.glb')).sort()) {
  const bytes = await readFile(new URL(name, source))
  const jsonLength = bytes.readUInt32LE(12)
  const document = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength))
  const [primitive] = document.meshes[0].primitives
  const { POSITION, NORMAL, COLOR_0 } = primitive.attributes
  if (document.meshes.length !== 1 || document.meshes[0].primitives.length !== 1 ||
      primitive.indices !== undefined || primitive.mode !== 4 || document.images?.length ||
      Object.keys(primitive.attributes).length !== 3 ||
      ![POSITION, NORMAL, COLOR_0].every(i => document.accessors[i].componentType === 5126 &&
        document.accessors[i].type === 'VEC3' && !document.accessors[i].sparse)) {
    throw new Error(`Unexpected vegetation export layout in ${name}`)
  }
  const read = index => {
    const accessor = document.accessors[index]
    const offset = 28 + jsonLength + (document.bufferViews[accessor.bufferView].byteOffset ?? 0)
      + (accessor.byteOffset ?? 0)
    return new Float32Array(bytes.buffer, bytes.byteOffset + offset, accessor.count * 3)
  }
  const position = read(POSITION), normal = read(NORMAL), color = read(COLOR_0)
  const sourceBounds = document.accessors[POSITION]
  const palm = /palms?\.glb$/.test(name)
  const components = palm || position.length / 9 > 3200 ? connectedParts(position) : []
  const skip = palm ? new Set(palmDisplayBase(components, position)) : new Set()
  const extras = palm || !components.length || /rocks|stump|stones|driftwood/.test(name)
    ? new Set() : distantLeaflets(components, position, sourceBounds)
  const extent = Math.max(...[...sourceBounds.min, ...sourceBounds.max].map(Math.abs))
  // Use signed, normalized positions with a uniform decode scale. The largest
  // tree moves by at most 0.11 mm, and packed normals preserve the flat facets.
  document.nodes[0].scale = [extent, extent, extent]
  document.extensionsUsed = ['KHR_mesh_quantization']
  document.extensionsRequired = ['KHR_mesh_quantization']
  const positions = [], normals = [], colors = [], indices = [], nearIndices = []
  const vertices = new Map()
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < position.length; i += 3) {
    const triangle = Math.floor(i / 9)
    if (skip.has(triangle)) continue
    const p = Array.from(position.subarray(i, i + 3), value => Math.round(value / extent * 32767))
    const n = Array.from(normal.subarray(i, i + 3), value => Math.round(value * 127))
    const c = Array.from(color.subarray(i, i + 3), value => Math.round(value * 65535))
    const key = [...p, ...n, ...c].join(',')
    if (!vertices.has(key)) {
      vertices.set(key, positions.length / 3)
      positions.push(...p)
      normals.push(...n)
      colors.push(...c)
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis], p[axis])
        max[axis] = Math.max(max[axis], p[axis])
      }
    }
    const target = extras.has(triangle) ? nearIndices : indices
    target.push(vertices.get(key))
  }
  if (nearIndices.length) {
    document.nodes[0].extras = { vegetationCoarse: indices.length }
    for (const index of nearIndices) indices.push(index)
  }

  const parts = [], views = [], accessors = []
  let offset = 0
  function append(array, componentType, type, target, properties = {}) {
    const padding = (4 - offset % 4) % 4
    if (padding) parts.push(Buffer.alloc(padding))
    offset += padding
    const part = Buffer.from(array.buffer)
    views.push({ buffer: 0, byteOffset: offset, byteLength: part.length, target })
    if (properties.normalized) views.at(-1).byteStride = array.BYTES_PER_ELEMENT * 4
    parts.push(part)
    offset += part.length
    accessors.push({ bufferView: views.length - 1, componentType, type,
      count: array.length / (properties.normalized ? 4 : 1), ...properties })
    return accessors.length - 1
  }
  const aligned = (values, ArrayType) => {
    const array = new ArrayType(values.length / 3 * 4)
    for (let i = 0, j = 0; i < values.length; i += 3, j += 4) {
      array[j] = values[i]
      array[j + 1] = values[i + 1]
      array[j + 2] = values[i + 2]
    }
    return array
  }
  primitive.attributes = {
    POSITION: append(aligned(positions, Int16Array), 5122, 'VEC3', 34962, { normalized: true, min, max }),
    NORMAL: append(aligned(normals, Int8Array), 5120, 'VEC3', 34962, { normalized: true }),
    COLOR_0: append(aligned(colors, Uint16Array), 5123, 'VEC3', 34962, { normalized: true }),
  }
  primitive.indices = vertices.size <= 65536
    ? append(new Uint16Array(indices), 5123, 'SCALAR', 34963)
    : append(new Uint32Array(indices), 5125, 'SCALAR', 34963)
  document.accessors = accessors
  document.bufferViews = views
  document.buffers = [{ byteLength: offset }]
  const packed = gzipSync(glb(document, Buffer.concat(parts)), { level: 9 })
  await writeFile(new URL(`${name}.gz`, output), packed)
  sourceBytes += bytes.length
  runtimeBytes += packed.length
}
console.log(`Vegetation GLBs: ${(sourceBytes / 1e6).toFixed(2)} MB source, ${(runtimeBytes / 1e6).toFixed(2)} MB packed`)
