import assert from 'node:assert/strict'
import test from 'node:test'
import { Color, DirectionalLight, Frustum, Group, InstancedMesh, Matrix4, MeshStandardMaterial, PerspectiveCamera, Scene, Sphere, SphereGeometry } from 'three'
import { createVisibility } from '../src/sea/rendering/visibility.ts'

test('packed instance selection matches Three across partial, full and empty views', () => {
  const scene = new Scene(), camera = new PerspectiveCamera(60, 1.6, .1, 150)
  const mesh = new InstancedMesh(new SphereGeometry(1), new MeshStandardMaterial(), 64)
  mesh.userData.staticInstances = true
  mesh.geometry.computeBoundingSphere()
  const matrix = new Matrix4(), color = new Color(), frustum = new Frustum()
  const spheres = Array.from({ length: mesh.count }, (_, i) => {
    matrix.makeScale(1, 1 + i % 3, 1).setPosition((i % 8 - 4) * 5, 0, Math.floor(i / 8) * 5)
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, color.setHex(i + 1))
    return new Sphere().copy(mesh.geometry.boundingSphere).applyMatrix4(matrix)
  })
  scene.add(mesh)
  const select = createVisibility(scene, { createQuery: () => null }, new AbortController().signal)
  for (const [z, yaw] of [[80, 0], [20, .3], [20, 1.4], [80, Math.PI], [20, 0], [80, 0]]) {
    camera.position.z = z
    camera.rotation.y = yaw
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const expected = spheres.flatMap((s, i) => frustum.intersectsSphere(s) ? [i + 1] : [])
    select(camera)
    mesh.onBeforeRender(null, scene, camera)
    const actual = Array.from({ length: mesh.count }, (_, i) => {
      mesh.getColorAt(i, color)
      return color.getHex()
    })
    assert.deepEqual(actual.sort((a, b) => a - b), expected)
    mesh.onAfterRender()
  }
})

test('late plant batches keep wind-blown edges, offscreen shadows and all instances after a turn', () => {
  const camera = new PerspectiveCamera(90, 1, .1, 100)
  const scene = new Scene(), plants = new Group(), sun = new DirectionalLight()
  scene.add(plants, sun, sun.target)
  const controller = new AbortController()
  const select = createVisibility(scene, { createQuery: () => null }, controller.signal, sun, plants)
  const mesh = new InstancedMesh(new SphereGeometry(.1), new MeshStandardMaterial(), 3)
  mesh.userData.windPadding = .18
  mesh.castShadow = true
  mesh.setMatrixAt(0, new Matrix4().makeTranslation(0,0,10))
  mesh.setMatrixAt(1, new Matrix4().makeTranslation(10.3,0,-10))
  mesh.setMatrixAt(2, new Matrix4().makeTranslation(0,0,-10))
  plants.add(mesh)
  for (const [yaw,count] of [[0,2],[Math.PI,1],[0,2]]) {
    camera.rotation.y = yaw
    camera.updateMatrixWorld()
    select(camera)
    mesh.onBeforeShadow(null,mesh,camera,sun.shadow.camera)
    assert.equal(mesh.count,3)
    mesh.onAfterShadow()
    mesh.onBeforeRender(null,scene,camera)
    assert.equal(mesh.count,count)
    mesh.onAfterRender()
    assert.equal(mesh.count,3)
  }
  controller.abort()
})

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

test('shadow draws retain off-screen casters as the light moves and restore the full raycast batch', () => {
  const camera = new PerspectiveCamera(55, 1, .1, 100)
  const scene = new Scene()
  const sun = new DirectionalLight()
  const mesh = new InstancedMesh(new SphereGeometry(1), new MeshStandardMaterial(), 24)
  mesh.userData.staticInstances = true
  mesh.castShadow = true
  const matrix = new Matrix4(), color = new Color()
  for (let i = 0; i < 24; i++) {
    const x = [30, 0, -30][i % 3]
    mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, -10))
    mesh.setColorAt(i, color.setHex(x + 31))
  }
  scene.add(mesh, sun, sun.target)
  const select = createVisibility(scene, { createQuery: () => null }, new AbortController().signal, sun)
  for (const x of [30, -30, 30]) {
    sun.position.set(x, 0, 10)
    sun.target.position.set(x, 0, -10)
    scene.updateMatrixWorld()
    select(camera)
    mesh.onBeforeShadow(null, mesh, camera, sun.shadow.camera)
    assert.equal(mesh.count, 16)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      mesh.getColorAt(i, color)
      assert.equal(matrix.elements[12], i < 8 ? 0 : x)
      assert.equal(color.getHex(), matrix.elements[12] + 31)
    }
    mesh.onAfterShadow()
    assert.equal(mesh.count, 24)
    mesh.onBeforeRender(null, scene, camera)
    assert.equal(mesh.count, 8)
    mesh.onAfterRender()
    assert.equal(mesh.count, 24)
  }
})
