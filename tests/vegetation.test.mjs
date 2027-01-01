import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { gunzipSync } from 'node:zlib'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

test('vegetation runtime models preserve the supplied geometry and palettes', async () => {
  const source = new URL('../asset-sources/vegetation/', import.meta.url)
  const runtime = new URL('../src/assets/vegetation/', import.meta.url)
  const inputs = (await readdir(source)).filter(name => name.endsWith('.glb')).sort()
  assert.deepEqual((await readdir(runtime)).filter(name => name.endsWith('.glb.gz')).sort(),
    inputs.map(name => name + '.gz'))
  assert.equal(inputs.length, 34)
  let packedSize = 0
  let distantModels = 0
  const loader = new GLTFLoader()
  for (const name of inputs) {
    const original = await readFile(new URL(name, source))
    const layout = JSON.parse(original.toString('utf8', 20, 20 + original.readUInt32LE(12)))
    const attributes = layout.meshes[0].primitives[0].attributes
    const originalVertices = layout.accessors[attributes.POSITION].count
    const packed = await readFile(new URL(name + '.gz', runtime))
    packedSize += packed.length
    const bytes = gunzipSync(packed)
    const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
    const { scene } = await loader.parseAsync(data, '')
    const [model] = scene.children
    const { geometry, material } = model
    const removed = /palms?\.glb$/.test(name) ? 95 : 0
    assert.equal(geometry.index.count / 3, originalVertices / 3 - removed, name)
    assert.ok(material.vertexColors && material.roughness >= .88 && material.metalness === 0, name)
    if (model.userData.vegetationCoarse) {
      assert.ok(model.userData.vegetationCoarse % 3 === 0)
      assert.ok(model.userData.vegetationCoarse / geometry.index.count < .87)
      distantModels++
    }
  }
  assert.ok(distantModels >= 8)
  assert.ok(packedSize < 5_000_000)
})
