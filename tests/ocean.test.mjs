import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DataUtils, Group, LinearFilter } from 'three'
import { createServer } from 'vite'

test('shore field follows the island outlines and stays fixed while the water grid snaps', async t => {
  const vite = await createServer({
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { coasts } = await vite.ssrLoadModule('/src/sea/islands.ts')
  const { createWater, radius } = await vite.ssrLoadModule('/src/sea/water.ts')
  const launch = new Group()
  let fullCount
  for (const low of [false, true]) {
    const water = createWater(coasts, low)
    const surface = water.mesh.getObjectByName('Lagoon')
    const bed = water.mesh.getObjectByName('Submerged sand')
    const uniforms = surface.material.uniforms
    const mask = uniforms.shore.value
    const region = uniforms.region.value
    const { width, height, data } = mask.image
    function distance(x, z) {
      const i = Math.floor((x - region.x) * width / region.z)
      const j = Math.floor((z - region.y) * height / region.w)
      return DataUtils.fromHalfFloat(data[j * width + i])
    }
    assert.equal(mask.magFilter, LinearFilter)
    assert.ok(distance(0, 0) > 5)
    assert.ok(distance(0, 42) > 18)
    for (const coast of coasts) {
      assert.ok(distance(coast.x, coast.z) < 0)
      const outline = coast.outline ?? Array.from({ length: 48 }, (_, i) => {
        const a = i * Math.PI / 24
        const r = radius(a, coast.x)
        return [coast.x + coast.rx * r * Math.cos(a), coast.z + coast.rz * r * Math.sin(a)]
      })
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
    assert.equal(uniforms.seconds.value, 0)
    assert.equal(surface.position.length(), 0)
  }
})
