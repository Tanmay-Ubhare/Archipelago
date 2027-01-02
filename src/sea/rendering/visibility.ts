import { Frustum, InstancedMesh, Matrix4, Sphere, type Camera, type DirectionalLight, type Group, type Object3D, type Scene } from 'three'

// Three culls an InstancedMesh as a single sphere. Some harbour batches
// span several islands. Keep the camera-visible instances at the front,
// followed by off-screen shadow casters. Restore the full count for rays.
function batchFor(mesh: InstancedMesh, windPadding = 0) {
  const count = mesh.count
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
  const matrix = new Matrix4()
  // Keep xyz and radius together in instance order. Use doubles so sphere
  // tests on the edge of a plane agree with Three's Frustum.intersectsSphere.
  const bounds = new Float64Array(count * 4)
  const sphere = new Sphere()
  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, matrix)
    sphere.copy(mesh.geometry.boundingSphere!).applyMatrix4(matrix)
    sphere.center.toArray(bounds, i * 4)
    bounds[i * 4 + 3] = sphere.radius + windPadding
  }
  if (!mesh.boundingSphere) mesh.computeBoundingSphere()
  const planes = new Float64Array(6 * 4)
  const local = new Matrix4()
  const frustum = new Frustum()
  const lightLocal = new Matrix4()
  const lightFrustum = new Frustum()
  const batch = { mesh, count, visible: count, casters: count, hiddenUntil: 0, nextProbe: 0, version: 0,
    select(projection: Matrix4, shadow?: Matrix4) {
      matrix.multiplyMatrices(projection, mesh.matrixWorld)
      const moved = !local.equals(matrix)
      if (moved) {
        local.copy(matrix)
        batch.version++
        batch.hiddenUntil = 0
        frustum.setFromProjectionMatrix(local)
      }
      if (shadow) {
        matrix.multiplyMatrices(shadow, mesh.matrixWorld)
        if (!moved && lightLocal.equals(matrix)) return
        lightLocal.copy(matrix)
        lightFrustum.setFromProjectionMatrix(lightLocal)
      } else if (!moved) return

      let changed = false
      function partition(volume: Frustum, front: number) {
        // Only planes cutting through the batch can split its instances.
        const group = mesh.boundingSphere!
        const radius = group.radius + windPadding
        let end = 0
        for (const plane of volume.planes) {
          const distance = plane.distanceToPoint(group.center)
          if (distance < -radius) return front
          if (distance >= radius) continue
          plane.normal.toArray(planes, end)
          planes[end + 3] = plane.constant
          end += 4
        }
        if (!end) return count
        instance: for (let i = front; i < count; i++) {
          const j = i * 4
          const x = bounds[j], y = bounds[j+1], z = bounds[j+2], limit = -bounds[j+3]
          for (let p = 0; p < end; p += 4) {
            if (planes[p]*x + planes[p+1]*y + planes[p+2]*z + planes[p+3] < limit) continue instance
          }
          if (i !== front) {
            swap(bounds, 4, i, front)
            swap(mesh.instanceMatrix.array, 16, i, front)
            if (mesh.instanceColor) swap(mesh.instanceColor.array, 3, i, front)
            changed = true
          }
          front++
        }
        return front
      }
      if (moved) batch.visible = partition(frustum, 0)
      batch.casters = shadow ? partition(lightFrustum, batch.visible) : count
      if (changed) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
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

export function createVisibility(scene: Scene, gl: WebGL2RenderingContext, signal: AbortSignal, sun?: DirectionalLight, plants?: Group) {
  const projection = new Matrix4()
  const shadow = new Matrix4()
  const batches: Batch[] = []
  const slots: Slot[] = []
  const target = gl.ANY_SAMPLES_PASSED_CONSERVATIVE
  for (let i=0; i<12; i++) {
    const query = gl.createQuery()
    if (query) slots.push({query, version:0, frame:0})
  }
  let frame = 0, budget = 0
  let view: Camera
  function register(mesh: Object3D) {
    if (!(mesh instanceof InstancedMesh) || !mesh.frustumCulled) return
    const padding = mesh.userData.windPadding
    const plant = typeof padding === 'number'
    if (plant ? mesh.count < 2 : !mesh.userData.staticInstances || !mesh.instanceColor || mesh.count < 24) return
    const batch = batchFor(mesh, padding)
    batches.push(batch)
    // Plants sway even with a stationary camera. Never reuse occlusion
    // results for them, and leave all instances available to the light.
    if (plant) {
      mesh.onBeforeRender = (_renderer, _scene, camera) => {
        if (camera === view) mesh.count = batch.visible
      }
      mesh.onAfterRender = () => { mesh.count = batch.count }
      return
    }
    if (sun && mesh.castShadow) {
      mesh.onBeforeShadow = (_renderer, _object, _view, lightCamera) => {
        if (lightCamera === sun.shadow.camera) mesh.count = batch.casters
      }
      mesh.onAfterShadow = () => { mesh.count = batch.count }
    }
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
  }
  scene.traverse(register)
  // The GLTF loader adds batches to this group after the initial traversal.
  const added = ({child}: {child: Object3D}) => register(child)
  plants?.addEventListener('childadded', added)
  signal.addEventListener('abort', () => {
    plants?.removeEventListener('childadded', added)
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
    // Prepare both prefixes before Three uploads the instance buffers.
    if (sun && (sun.shadow.autoUpdate || sun.shadow.needsUpdate)) {
      sun.shadow.updateMatrices(sun)
      const light = sun.shadow.camera
      shadow.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
    }
    for (const batch of batches) {
      const mesh = batch.mesh
      if (!mesh.visible) continue
      batch.select(projection, sun && mesh.castShadow && mesh.userData.windPadding === undefined ? shadow : undefined)
    }
  }
}
