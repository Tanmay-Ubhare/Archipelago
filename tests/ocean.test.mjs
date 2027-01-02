import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, DataUtils, Frustum, Group, LinearFilter, Matrix4, Mesh, MeshStandardMaterial, NoColorSpace, PerspectiveCamera, ShaderLib, ShapeUtils, Vector2 } from 'three'
import { createServer } from 'vite'

test('shore field follows the island outlines and stays fixed while the water grid snaps', async t => {
  const vite = await createServer({
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { coasts } = await vite.ssrLoadModule('/src/sea/world/islands.ts')
  const { sampleIslandCoast } = await vite.ssrLoadModule('/src/sea/world/world.ts')
  const { sampleHeroSand } = await vite.ssrLoadModule('/src/sea/terrain/sampleIsland.ts')
  for (const [x,z] of sampleIslandCoast.outline) {
    assert.ok(Math.abs(sampleHeroSand(x,z).t - 1) < 1e-6, 'sand must follow the collision ring')
  }
  const { createWater, radius } = await vite.ssrLoadModule('/src/sea/water/water.ts')
  const { Geometry } = await vite.ssrLoadModule('/src/sea/terrain/geometry.ts')
  const fixtures = new Geometry()
  fixtures.post([4, -.9, 32], [4, 1.1, 32], .36, 0x674734)
  fixtures.rock([8, .14, 32], [.68,.6,.64], 0x7d5948)
  fixtures.rock([12, -.72, 32], [.5,.23,.55], 0x7d5948)
  const contacts = fixtures.build('Static water-contact fixtures',false)
  const launch = new Group()
  let fullCount
  for (const low of [false, true]) {
    const water = createWater(coasts, low, [contacts])
    const surface = water.mesh.getObjectByName('Lagoon')
    const bed = water.mesh.getObjectByName('Submerged sand')
    const uniforms = surface.material.uniforms
    const beach = new Mesh(undefined, new MeshStandardMaterial({ vertexColors: true }))
    const shader = { ...ShaderLib.standard, uniforms: {} }
    water.bindBeach([beach])
    beach.material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.beachTime, uniforms.seconds)
    assert.equal(shader.uniforms.beachNoise, uniforms.ripples)
    assert.equal(shader.uniforms.beachMask, uniforms.shore)
    assert.equal(shader.uniforms.beachRegion, uniforms.region)
    const mask = uniforms.shore.value
    const region = uniforms.region.value
    assert.equal(water.shoreline.texture, mask)
    assert.equal(water.shoreline.region, region)
    const { width, height, data } = mask.image
    function distance(x, z) {
      const i = Math.floor((x - region.x) * width / region.z)
      const j = Math.floor((z - region.y) * height / region.w)
      return DataUtils.fromHalfFloat(data[j * width + i])
    }
    assert.equal(mask.magFilter, LinearFilter)
    const contact = uniforms.contacts.value
    assert.equal(contact.colorSpace, NoColorSpace)
    const ringDistance = (x,z) => {
      const {width,height,data}=contact.image
      const u=Math.floor((x-region.x)*width/region.z)
      const v=Math.floor((z-region.y)*height/region.w)
      return data[v*width+u]/255-.5
    }
    assert.ok(ringDistance(4,32)<-.10)
    assert.ok(ringDistance(4.52,32)>0 && ringDistance(4.52,32)<.32)
    assert.ok(ringDistance(8,32)<-.20)
    assert.equal(ringDistance(12,32),.5)
    assert.equal(ringDistance(2,32),.5)
    assert.ok(distance(0, 0) > 5)
    assert.ok(distance(0, 42) > 18)
    const texelX = region.z / width, texelZ = region.w / height
    const fx = coasts[0].x, fz = coasts[0].z
    const x = region.x + (Math.floor((fx - region.x) / texelX) + .5) * texelX
    const z = region.y + (Math.floor((fz - region.y) / texelZ) + .5) * texelZ
    assert.ok(water.shoreline.distance(x, z) < 0)
    assert.equal(water.shoreline.distance(x, z), distance(x, z))
    const blended = (distance(x, z) + distance(x + texelX, z) +
      distance(x, z + texelZ) + distance(x + texelX, z + texelZ)) / 4
    assert.equal(water.shoreline.distance(x + texelX / 2, z + texelZ / 2), blended)
    for (const coast of coasts) {
      const outline = coast.outline ?? Array.from({ length: 48 }, (_, i) => {
        const a = i * Math.PI / 24
        const r = radius(a, coast.x)
        return [coast.x + coast.rx * r * Math.cos(a), coast.z + coast.rz * r * Math.sin(a)]
      })
      // A concave bank's bounding-box centre can sit in a navigable cove.
      const points = outline.map(([x,z])=>new Vector2(x,z))
      const interior = ShapeUtils.triangulateShape(points, []).some(triangle=>{
        const [a,b,c]=triangle.map(index=>points[index])
        return distance((a.x+b.x+c.x)/3,(a.y+b.y+c.y)/3)<-.3
      })
      assert.ok(interior, `missing inland shore mask near ${coast.x},${coast.z}`)
      for (const [x, z] of outline) {
        const d = distance(x, z)
        assert.ok(Math.abs(d) < .19, `shore error ${d} m`)
      }
    }
    const positions = surface.geometry.getAttribute('position')
    if (!low) fullCount = positions.count
    else assert.ok(positions.count < fullCount)
    for (let i = 0; i < positions.count; i++) assert.equal(positions.getY(i), 0)
    launch.position.set(1.37, 0, -35.22)
    launch.rotation.y = -Math.PI / 2
    water.update(2.5, launch)
    assert.deepEqual(surface.position.toArray(), [low ? 1 : 1.5, 0, -35])
    assert.deepEqual(bed.position.toArray(), [0, 0, 0])
    assert.equal(uniforms.hull.value.x, launch.position.x)
    assert.equal(uniforms.hull.value.y, launch.position.z)
    assert.equal(uniforms.hull.value.w, 1)
    assert.equal(uniforms.seconds.value, 2.5)
    assert.equal(bed.material.uniforms.seconds, uniforms.seconds)
    launch.position.set(0, 0, 0)
    water.update(0, launch)
    assert.equal(surface.geometry.getAttribute('position'), positions)
    assert.equal(uniforms.shore.value, mask)
    assert.equal(uniforms.contacts.value, contact)
    assert.equal(uniforms.seconds.value, 0)
    assert.equal(surface.position.length(), 0)
    checkWaterCoverage(surface)
  }
})

function checkWaterCoverage(surface) {
  const {index,attributes:{position}} = surface.geometry
  const full = index.array.slice()
  const camera = new PerspectiveCamera(56,16/9,.35,500)
  const box = new Box3()
  for (const [x,z,angle,aspect] of [[0,0,0,16/9],[42,-19,1.4,390/844],[-7,14,3,1],[0,0,0,16/9]]) {
    surface.position.set(x,0,z)
    surface.updateMatrixWorld()
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    camera.position.set(x+20*Math.sin(angle),12,z+20*Math.cos(angle))
    camera.lookAt(x,0,z)
    camera.updateMatrixWorld()
    surface.onBeforeRender(null,null,camera)
    const count = surface.geometry.drawRange.count
    assert.ok(count > 0 && count < full.length)
    const version = index.version
    surface.onBeforeRender(null,null,camera)
    assert.equal(index.version,version,'unchanged camera must reuse the index buffer')
    const projection = new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const frustum = new Frustum().setFromProjectionMatrix(projection.multiply(surface.matrixWorld))
    let kept = 0
    for (let i=0; i<full.length; i+=6) {
      if (kept < count && index.array[kept] === full[i]) {
        for (let j=0; j<6; j++) assert.equal(index.array[kept++],full[i+j])
      } else {
        box.min.fromBufferAttribute(position,full[i]).y = -.475
        box.max.fromBufferAttribute(position,full[i+4]).y = .235
        assert.ok(!frustum.intersectsBox(box),'removed cell could contain visible waves')
      }
    }
    assert.equal(kept,count)
  }
}
