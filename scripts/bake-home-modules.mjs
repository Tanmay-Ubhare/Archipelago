import { readFile, writeFile } from 'node:fs/promises'
import { Box3, Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const originals = new URL('../asset-sources/home/', import.meta.url)
const runtime = new URL('../src/assets/home/', import.meta.url)
const loader = new GLTFLoader()
const packed = {}
const vertex = new Vector3()
const round = value => Math.round(value * 10000) / 10000

for (const name of ['wall', 'pillarWood', 'planks', 'hedge']) {
  const file = await readFile(new URL(name + '.glb', originals))
  const { scene } = await loader.parseAsync(Uint8Array.from(file).buffer, '')
  const box = new Box3().setFromObject(scene)
  const span = box.getSize(new Vector3())
  const pivot = box.getCenter(new Vector3())
  pivot.y = box.min.y
  const parts = []
  scene.updateMatrixWorld(true)
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return
    const position = object.geometry.attributes.position
    const points = []
    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position,i).applyMatrix4(object.matrixWorld).sub(pivot).divide(span)
      points.push(...vertex.toArray().map(round))
    }
    const index = object.geometry.index
    parts.push({ material:object.material.name, points,
      indices:index ? Array.from(index.array) : Array.from({ length:position.count },(_,i)=>i) })
  })
  packed[name] = parts
}
await writeFile(new URL('modules.json', runtime), JSON.stringify(packed) + '\n')
