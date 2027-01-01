import { Frustum, InstancedMesh, Matrix4, Sphere, type Camera, type Scene } from 'three'

// Three culls an InstancedMesh as a single sphere. Some harbour batches
// span several islands. Keep the camera-visible instances at the front,
// leaving the complete batch available for shadows and camera raycasts.
function batchFor(mesh: InstancedMesh) {
  const count = mesh.count
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
  const matrix = new Matrix4()
  const bounds = Array.from({length: count}, (_, i) => {
    mesh.getMatrixAt(i, matrix)
    return new Sphere().copy(mesh.geometry.boundingSphere!).applyMatrix4(matrix)
  })
  if (!mesh.boundingSphere) mesh.computeBoundingSphere()
  const local = new Matrix4()
  const frustum = new Frustum()
  const batch = { mesh, count, visible: count, hiddenUntil: 0, nextProbe: 0, version: 0,
    select(projection: Matrix4) {
      matrix.multiplyMatrices(projection, mesh.matrixWorld)
      if (local.equals(matrix)) return
      local.copy(matrix)
      batch.version++
      batch.hiddenUntil = 0
      frustum.setFromProjectionMatrix(local)
      if (!frustum.intersectsSphere(mesh.boundingSphere!)) {
        batch.visible = 0
        return
      }
      let front = 0, changed = false
      for (let i = 0; i < count; i++) {
        if (!frustum.intersectsSphere(bounds[i])) continue
        if (i !== front) {
          const sphere = bounds[i]
          bounds[i] = bounds[front]
          bounds[front] = sphere
          swap(mesh.instanceMatrix.array, 16, i, front)
          swap(mesh.instanceColor!.array, 3, i, front)
          changed = true
        }
        front++
      }
      batch.visible = front
      if (changed) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor!.needsUpdate = true
      }
    },
  }
  return batch
}

function swap(values: { [index:number]:number }, stride:number, i:number, j:number) {
  for (let k=0; k<stride; k++) {
    const a=i*stride+k, b=j*stride+k, temp=values[a]
    values[a]=values[b]
    values[b]=temp
  }
}

type Batch = ReturnType<typeof batchFor>
type Slot = { query: WebGLQuery, batch?: Batch, version: number, frame: number }

export function createVisibility(scene: Scene, gl: WebGL2RenderingContext, signal: AbortSignal) {
  const projection = new Matrix4()
  const batches: Batch[] = []
  const slots: Slot[] = []
  const target = gl.ANY_SAMPLES_PASSED_CONSERVATIVE
  for (let i=0; i<12; i++) {
    const query = gl.createQuery()
    if (query) slots.push({query, version:0, frame:0})
  }
  let frame = 0, budget = 0
  let view: Camera
  scene.traverse(mesh => {
    if (!(mesh instanceof InstancedMesh) || !mesh.userData.staticInstances ||
        !mesh.instanceColor || mesh.count < 24 || !mesh.frustumCulled) return
    const batch = batchFor(mesh)
    batches.push(batch)
    const triangles = (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3
    let active = false
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      if (camera !== view || mesh.material.transparent) return
      mesh.count = frame <= batch.hiddenUntil ? 0 : batch.visible
      // Query real opaque draws, never a synchronous depth readback. Only
      // reuse negative results briefly and only for the identical transform.
      if (!budget || batch.nextProbe > frame || triangles * mesh.count < 2400) return
      const slot = slots.find(item => !item.batch)
      if (!slot) return
      slot.batch = batch
      slot.version = batch.version
      slot.frame = frame
      batch.nextProbe = frame + 24
      budget--
      active = true
      gl.beginQuery(target, slot.query)
    }
    mesh.onAfterRender = () => {
      if (active) gl.endQuery(target)
      active = false
      mesh.count = batch.count
    }
  })
  signal.addEventListener('abort', () => {
    for (const slot of slots) gl.deleteQuery(slot.query)
  }, {once:true})
  return (camera: Camera) => {
    view = camera
    frame++
    budget = 4
    for (const slot of slots) {
      const batch = slot.batch
      if (!batch || !gl.getQueryParameter(slot.query, gl.QUERY_RESULT_AVAILABLE)) continue
      if (slot.version === batch.version && frame - slot.frame <= 2 &&
          !gl.getQueryParameter(slot.query, gl.QUERY_RESULT)) {
        batch.hiddenUntil = slot.frame + 2
        batch.nextProbe = batch.hiddenUntil + 1
      }
      slot.batch = undefined
    }
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    for (const batch of batches) batch.select(projection)
  }
}
