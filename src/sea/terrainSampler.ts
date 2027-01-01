import { BufferGeometry, Mesh, Raycaster, Vector3 } from 'three'

// Build-time vertical rays only. Keep the original winding, face order and
// vertex attributes so a root on a seam lands on the same triangle.
export function terrainSampler(terrain: Mesh, height = 24) {
  terrain.updateWorldMatrix(true, false)
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  const source = terrain.geometry
  const { index, attributes: { position } } = source
  const cells = new Map<number, number[]>()
  const cell = (x: number) => Math.floor(x / 2)
  const key = (x: number, z: number) => x + z * 1024
  const vertices = [new Vector3(), new Vector3(), new Vector3()]
  const [a,b,c] = vertices
  const vertex = (i: number) => index ? index.getX(i) : i
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    for (let j = 0; j < 3; j++) {
      vertices[j].fromBufferAttribute(position, vertex(i+j)).applyMatrix4(terrain.matrixWorld)
    }
    const east = cell(Math.max(a.x,b.x,c.x)), south = cell(Math.max(a.z,b.z,c.z))
    for (let x = cell(Math.min(a.x,b.x,c.x)); x <= east; x++) {
      for (let z = cell(Math.min(a.z,b.z,c.z)); z <= south; z++) {
        const id = key(x,z)
        let faces = cells.get(id)
        if (!faces) cells.set(id, faces = [])
        faces.push(vertex(i),vertex(i+1),vertex(i+2))
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.attributes = source.attributes
  if (!source.boundingSphere) source.computeBoundingSphere()
  geometry.boundingSphere = source.boundingSphere
  const patch = new Mesh(geometry, terrain.material)
  patch.matrixWorld.copy(terrain.matrixWorld)
  const indices = new Map<number, NonNullable<BufferGeometry['index']>>()
  return (x: number, z: number) => {
    const id = key(cell(x), cell(z))
    const faces = cells.get(id)
    if (!faces) return
    let triangles = indices.get(id)
    if (!triangles) {
      geometry.setIndex(faces)
      triangles = geometry.index!
      indices.set(id, triangles)
    }
    geometry.setIndex(triangles)
    ray.ray.origin.set(x, height, z)
    return ray.intersectObject(patch, false)[0]
  }
}
