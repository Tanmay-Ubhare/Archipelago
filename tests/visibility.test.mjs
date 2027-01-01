import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, InstancedMesh, Matrix4, MeshStandardMaterial, PerspectiveCamera, Scene, SphereGeometry } from 'three'
import { createVisibility } from '../src/sea/rendering/visibility.ts'

test('camera turns immediately restore occluded props, their colors and the full shadow batch', () => {
  const camera = new PerspectiveCamera(55, 1, .1, 100)
  const scene = new Scene()
  const mesh = new InstancedMesh(new SphereGeometry(1, 16, 12), new MeshStandardMaterial(), 24)
  mesh.userData.staticInstances = true
  const matrix = new Matrix4(), color = new Color()
  for (let i=0; i<mesh.count; i++) {
    const side = i%2 ? -1 : 1
    mesh.setMatrixAt(i, matrix.makeTranslation(0, 0, side*(10+i)))
    mesh.setColorAt(i, color.setHex(side < 0 ? 0xff0000 : 0x0000ff))
  }
  scene.add(mesh)
  const controller = new AbortController()
  let created=0, deleted=0, pending=false
  const gl = {
    QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2,
    createQuery: () => ({id:++created}),
    deleteQuery: () => deleted++,
    beginQuery: () => { assert.equal(pending,false); pending=true },
    endQuery: () => { assert.equal(pending,true); pending=false },
    getQueryParameter: (_, key) => key === 1,
  }
  const select = createVisibility(scene, gl, controller.signal)
  function draw(expected, tint) {
    camera.updateMatrixWorld()
    select(camera)
    assert.equal(mesh.count,24)
    mesh.onBeforeRender(null,scene,camera)
    assert.equal(mesh.count,expected)
    for(let i=0;i<mesh.count;i++) {
      mesh.getColorAt(i,color)
      assert.equal(color.getHex(),tint)
    }
    mesh.onAfterRender()
    assert.equal(mesh.count,24)
    assert.equal(pending,false)
  }
  draw(12,0xff0000)
  draw(0)
  camera.rotation.y=Math.PI
  draw(12,0x0000ff)
  camera.rotation.y=0
  draw(12,0xff0000)
  controller.abort()
  assert.equal(deleted,created)
})
