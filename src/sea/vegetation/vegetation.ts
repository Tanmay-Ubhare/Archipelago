import {
  BufferAttribute, BufferGeometry, Float32BufferAttribute, InstancedMesh, InterleavedBufferAttribute, Mesh, MeshDepthMaterial,
  MeshStandardMaterial, RGBADepthPacking, Vector3,
  type Camera, type Group,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { coastWind } from './coastWind'
import type { WindUniform } from './foliage'
import { vegetationAssets, vegetationUrl, type VegetationId } from './vegetationAssets'
import type { VegetationPlacement } from './vegetationLayout'

type Batch = {
  id: VegetationId
  x: number
  z: number
  radius: number
  placements: VegetationPlacement[]
  mesh?: InstancedMesh
  full?: BufferGeometry
  coarse?: BufferGeometry
}

function vegetationMaterial(material: MeshStandardMaterial | MeshDepthMaterial, wind: WindUniform,
    moving: boolean, fill = 0) {
  material.customProgramCacheKey = () => `coastal-plant/${moving}/${fill}`
  material.onBeforeCompile = shader => {
    if (fill) {
      // The vertex palette supplies a small amount of foliage bounce in
      // shade. It keeps fine leaves readable against the dark coastal rock.
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * ${fill};`)
    }
    if (!moving) return
    shader.uniforms.plantSeconds = wind
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float plantFlex;\nuniform float plantSeconds;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float phase = dot(instanceMatrix[3].xz, vec2(.31, .23));
        float gust = sin(plantSeconds * 1.35 + phase) * .72 + sin(plantSeconds * 2.45 + phase * 1.6) * .28;
        vec3 windWorld = vec3(${coastWind.x}, .10, ${coastWind.z}) * gust;
        vec3 right = instanceMatrix[0].xyz;
        vec3 up = instanceMatrix[1].xyz;
        vec3 forward = instanceMatrix[2].xyz;
        transformed += plantFlex * vec3(dot(windWorld, right), dot(windWorld, up), dot(windWorld, forward)) /
          dot(right, right);`)
  }
}

function prepareMesh(mesh: Mesh, id: VegetationId) {
  const { anchor, motion } = vegetationAssets[id]
  const geometry = mesh.geometry
  const packed = geometry.getAttribute('position')
  const extent = mesh.scale.x
  const vertices = new Float32Array(packed.count * 3)
  for (let i = 0; i < packed.count; i++) {
    vertices[i * 3] = packed.getX(i) * extent - anchor[0]
    vertices[i * 3 + 1] = packed.getY(i) * extent - anchor[1]
    vertices[i * 3 + 2] = packed.getZ(i) * extent - anchor[2]
  }
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  if (motion === 'still') return
  const height = geometry.boundingBox!.max.y
  const position = geometry.getAttribute('position')
  const color = geometry.getAttribute('color')
  const flex = new Uint8Array(position.count)
  const warmFoliage = id.startsWith('sea-almond') || id === 'hibiscus' || id === 'bougainvillea'
  for (let i = 0; i < flex.length; i++) {
    const y = Math.max(0, position.getY(i) / height)
    if (motion === 'canopy') {
      const r = color.getX(i), g = color.getY(i), b = color.getZ(i)
      const leaf = g > r * .65 || warmFoliage && (r > .37 && g > r * .16 || b > r * .62)
      // Wood and roots in the palette have a low red value and little green or blue.
      // At the same vertex height the trunk stays still while leaves move.
      if (leaf) {
        flex[i] = Math.round(30 * Math.max(0, (y - .19) / .81))
        if (id.includes('palm') || g > r * .96) {
          const value = Math.min(1, .22 + g * 1.32 + y * .12)
          color.setXYZ(i, .025 + value * value * .11, value, .085 + value * .16)
        }
      }
    } else {
      flex[i] = Math.round((motion === 'water' ? 12 : 19) * y * y)
    }
  }
  geometry.setAttribute('plantFlex', new BufferAttribute(flex, 1, true))
}

export function createVegetation(group: Group, regions: readonly VegetationPlacement[][],
    wind: WindUniform, low: boolean, signal: AbortSignal) {
  const batches: Batch[] = []
  const byModel = new Map<VegetationId, Batch[]>()
  for (const placements of regions) {
    const cells = new Map<string, VegetationPlacement[]>()
    for (const plant of placements) {
      const id = `${plant.id}/${Math.floor(plant.x / 30)}/${Math.floor(plant.z / 30)}`
      const cell = cells.get(id) ?? []
      cell.push(plant)
      cells.set(id, cell)
    }
    for (const cell of cells.values()) {
      const id = cell[0].id
      const x = cell.reduce((sum, entry) => sum + entry.x, 0) / cell.length
      const z = cell.reduce((sum, entry) => sum + entry.z, 0) / cell.length
      const radius = Math.max(...cell.map(entry => Math.hypot(entry.x - x, entry.z - z)))
      const batch = { id, x, z, radius, placements: cell }
      batches.push(batch)
      const model = byModel.get(id) ?? []
      model.push(batch)
      byModel.set(id, model)
    }
  }

  const loader = new GLTFLoader()
  const started = new Set<VegetationId>()
  const detailGeometries = new Set<BufferGeometry>()
  signal.addEventListener('abort', () => {
    for (const geometry of detailGeometries) geometry.dispose()
  }, { once: true })
  let pending = 0
  let loaded = 0
  let failed = 0
  let bufferBytes = 0
  const plants = regions.reduce((count, placements) => count + placements.length, 0)
  let lastSelection = -Infinity
  let lastX = Infinity, lastZ = Infinity
  const direction = new Vector3()
  const distanceFrom = (x: number, z: number, batch: Batch) =>
    Math.max(0, Math.hypot(x - batch.x, z - batch.z) - batch.radius)
  const range = (batch: Batch) => vegetationAssets[batch.id].distance * (low ? .76 : 1)

  async function load(id: VegetationId) {
    started.add(id)
    pending++
    try {
      const url = vegetationUrl(id)
      if (!url) throw new Error('Missing packed model')
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const bytes = await response.arrayBuffer()
      const magic = new Uint8Array(bytes, 0, 2)
      // Vite serves this extension with Content-Encoding. Static hosts can
      // serve the same file as raw gzip, so check what Fetch actually returned.
      const data = magic[0] === 0x1f && magic[1] === 0x8b
        ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        : bytes
      const { scene } = await loader.parseAsync(data, '')
      const source = scene.children[0]
      if (!(source instanceof Mesh) || !(source.material instanceof MeshStandardMaterial)) {
        throw new Error('Unexpected packed vegetation model')
      }
      if (signal.aborted) {
        source.geometry.dispose()
        source.material.dispose()
        return
      }
      prepareMesh(source, id)
      const geometry: BufferGeometry = source.geometry
      const coarseCount = Number(source.userData.vegetationCoarse)
      let coarse: BufferGeometry | undefined
      if (Number.isInteger(coarseCount) && coarseCount > 0) {
        coarse = new BufferGeometry()
        coarse.attributes = geometry.attributes
        coarse.setIndex(geometry.index)
        coarse.boundingBox = geometry.boundingBox
        coarse.boundingSphere = geometry.boundingSphere
        coarse.setDrawRange(0, coarseCount)
        detailGeometries.add(coarse)
        detailGeometries.add(geometry)
      }
      for (const attribute of Object.values(geometry.attributes)) {
        bufferBytes += attribute instanceof InterleavedBufferAttribute
          ? attribute.data.array.byteLength : attribute.array.byteLength
      }
      bufferBytes += geometry.index?.array.byteLength ?? 0
      const moving = vegetationAssets[id].motion !== 'still'
      const material = source.material
      const depth = vegetationAssets[id].shadow > 0 && moving
        ? new MeshDepthMaterial({ depthPacking: RGBADepthPacking }) : undefined
      vegetationMaterial(material, wind, moving, moving ? .16 : .045)
      if (depth) vegetationMaterial(depth, wind, true)
      for (const batch of byModel.get(id)!) {
        const mesh = new InstancedMesh(geometry, material, batch.placements.length)
        mesh.name = `Vegetation · ${id}`
        for (const [i, placement] of batch.placements.entries()) mesh.setMatrixAt(i, placement.matrix)
        mesh.computeBoundingSphere()
        mesh.boundingSphere!.radius += .18
        mesh.userData.windPadding = moving ? .18 : 0
        mesh.customDepthMaterial = depth
        mesh.visible = false
        bufferBytes += mesh.instanceMatrix.array.byteLength
        batch.mesh = mesh
        batch.full = geometry
        batch.coarse = coarse
        group.add(mesh)
      }
      loaded++
    } catch (error) {
      if (!signal.aborted) {
        failed++
        console.warn(`Vegetation model ${id} could not load`, error)
      }
    } finally {
      pending--
    }
  }

  return {
    update(view: Camera, boat: Vector3, now: number) {
      const { x, z } = view.position
      for (const batch of batches) {
        const mesh = batch.mesh
        if (!mesh) continue
        // Test the same centre-to-edge thresholds without two square roots
        // per batch. Preserve visibility and detail hysteresis.
        const distanceSq = Math.min((x-batch.x)**2 + (z-batch.z)**2,
          (boat.x-batch.x)**2 + (boat.z-batch.z)**2)
        mesh.visible = distanceSq <= (range(batch) + batch.radius + (mesh.visible ? 3 : 0))**2
        const plant = vegetationAssets[batch.id]
        if (batch.coarse) {
          const threshold = plant.detailDistance * (low ? .66 : 1) + (mesh.geometry === batch.full ? 2 : 0)
          mesh.geometry = distanceSq > (threshold + batch.radius)**2 ? batch.coarse : batch.full!
        }
        mesh.receiveShadow = distanceSq < (76 + batch.radius)**2
        const shadow = plant.shadow
        mesh.castShadow = shadow > 0 && mesh.visible && distanceSq < (shadow + 33 + batch.radius)**2
      }
      if (started.size === byModel.size || signal.aborted || pending >= 4 ||
          now - lastSelection < 170 && Math.hypot(x - lastX, z - lastZ) < 12) return
      lastSelection = now
      lastX = x
      lastZ = z
      view.getWorldDirection(direction)
      const nearby = batches.flatMap(batch => {
        if (started.has(batch.id)) return []
        const distance = Math.min(distanceFrom(x, z, batch), distanceFrom(boat.x, boat.z, batch))
        if (distance > 32 && direction.x * (batch.x - x) + direction.z * (batch.z - z) < -distance * .18) return []
        const priority = distance / range(batch)
        return distance < range(batch) + 12 ? [{ id: batch.id, priority }] : []
      }).sort((a, b) => a.priority - b.priority)
      for (const { id } of nearby) {
        if (!started.has(id)) void load(id)
        if (pending === 4) break
      }
    },
    metrics() {
      return { loaded, failed, models: byModel.size, plants, bufferBytes }
    },
  }
}
