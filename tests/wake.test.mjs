import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DataTexture, Group, Vector4 } from 'three'
import { Wake, wakeLifetime } from '../src/sea/water/wake.ts'
import { waveHeight } from '../src/sea/water/waves.ts'
import { propulsion } from '../src/sea/navigation/simulation.ts'

const boost = { speed: propulsion.boostSpeed, power: 1, boost: 1 }
const idle = { speed: 0, power: 0, boost: 0 }

function fixture(low = false, shoreline) {
  const hull = new Group(), motor = new Group()
  const stern = [new Group(), new Group()]
  stern[0].position.set(-.62, 0, 2.52)
  stern[1].position.set(.62, 0, 2.52)
  motor.position.z = 3
  hull.add(...stern, motor)
  const wake = new Wake(propulsion.boostSpeed, low, shoreline)
  return { wake, hull, motor, stern, geometry: wake.mesh.geometry, spray: wake.spray.mesh }
}

test('resolved stern history widens on its original axes and resamples current wave height', () => {
  const { wake, hull, stern, geometry } = fixture()
  let time = 0
  const height = (x, z) => waveHeight(x, z, time)
  const p = geometry.attributes.position
  wake.update(stern, boost, time, height)
  hull.position.z -= 1.3
  wake.update(stern, boost, time = .1, height)
  const oldX = p.getX(2)
  assert.ok(oldX < -.62)
  const sampleDistance = p.getZ(2) - p.getZ(7)
  assert.ok(sampleDistance >= .24 && sampleDistance <= .35)
  for (let i = 1; i <= 10; i++) {
    hull.rotation.y -= .08
    hull.translateZ(-.8)
    time += .1
    wake.update(stern, boost, time, height)
  }
  assert.ok(p.getX(2) < oldX)
  assert.ok(Math.abs(p.getZ(2) - 2.52) < 1e-5)
  for (let i = 0; i < geometry.drawRange.count; i++) {
    const j = geometry.index.getX(i)
    assert.ok(Math.abs(p.getY(j) - height(p.getX(j), p.getZ(j)) - .014) < 1e-5)
  }
})

test('trail and spray stay bounded at 30/60/120 Hz, clear on teleport and reset during boost', () => {
  for (const fps of [30, 60, 120]) {
    const { wake, hull, stern, motor, geometry, spray } = fixture(fps === 30)
    const { position, ribbon } = geometry.attributes
    const index = geometry.index, instances = spray.instanceMatrix
    assert.equal(instances.count, fps === 30 ? 24 : 72)
    for (let i = 0; i <= 10 * fps; i++) {
      hull.position.z = -boost.speed * i / fps
      wake.update(stern, boost, i / fps, undefined, motor, .7)
      assert.ok(geometry.drawRange.count <= 24 * (3 * 160 + 16))
      assert.ok(spray.count <= instances.count)
    }
    assert.equal(position, geometry.attributes.position)
    assert.equal(ribbon, geometry.attributes.ribbon)
    assert.equal(index, geometry.index)
    assert.equal(instances, spray.instanceMatrix)
    assert.ok(spray.count > 0)
    const trailLength = position.getZ(2) - (hull.position.z + 2.52)
    assert.ok(trailLength > 2.5 * boost.speed - .35 && trailLength <= 2.5 * boost.speed)
    hull.position.set(60, 0, 35)
    wake.update(stern, boost, 10.02, undefined, motor)
    assert.equal(spray.count, 0)
    assert.equal(geometry.drawRange.count, 0)
    hull.position.z -= 1
    wake.update(stern, boost, 10.1, undefined, motor)
    assert.ok(spray.count && wake.mesh.visible)
    for (let i = 0; i < geometry.drawRange.count; i++) {
      assert.ok(Math.abs(position.getX(index.getX(i)) - 60) < 2)
    }
    wake.reset()
    assert.equal(spray.count, 0)
    assert.equal(geometry.drawRange.count, 0)
    wake.update(stern, idle, 10.2, undefined, motor)
    assert.equal(wake.mesh.visible, false)
  }
})

test('reverse reduces foam, idle expires the trail, reduced motion suppresses spray', () => {
  const { wake, hull, stern, geometry, spray } = fixture()
  function run(speed) {
    wake.reset()
    for (let i = 0; i <= 12; i++) {
      hull.position.z = -speed * i / 10
      wake.update(stern, { ...idle, speed }, i / 10, undefined, undefined, 0, true)
    }
    return geometry.attributes.ribbon.getY(7)
  }
  assert.ok(run(-3) < run(3))
  run(13)
  assert.equal(spray.count, 0)
  wake.update(stern, idle, 3.8)
  assert.equal(geometry.drawRange.count, 0)
})

test('propeller axis steers the wash and releasing power lets it decay', () => {
  const { wake, motor, stern, geometry } = fixture()
  const { ribbon, position } = geometry.attributes
  motor.rotation.y = .44
  wake.update(stern, idle, 0, undefined, motor)
  wake.update(stern, { ...idle, power: 1 }, .1, undefined, motor)
  assert.ok(position.getX(42) > 0)
  const alpha = ribbon.getY(42)
  wake.update(stern, idle, .2, undefined, motor)
  assert.ok(ribbon.getY(42) < alpha && ribbon.getY(42) > 0)
  for (let i = 3; i < 15; i++) wake.update(stern, idle, i / 10, undefined, motor)
  assert.equal(wake.mesh.visible, false)
})

test('steered motor droplets share the shoreline mask and expire after a clock gap', () => {
  const shoreline = {
    texture: new DataTexture(),
    region: new Vector4(-10, -10, 20, 20),
    distance: x => .62 - x,
  }
  const { wake, hull, stern, motor, geometry, spray } = fixture(false, shoreline)
  const material = wake.mesh.material
  assert.equal(material.uniforms.shore.value, shoreline.texture)
  assert.equal(material.uniforms.region.value, shoreline.region)
  assert.equal(material.defines.USE_SHORE, 1)
  const reverse = { speed: -propulsion.reverseSpeed, power: -1, boost: 0 }
  motor.rotation.y = .65
  let offTheMotor = false
  for (let i = 0; i < 90; i++) {
    hull.position.z = -reverse.speed * i / 60
    wake.update(stern, reverse, i / 60, undefined, motor)
    const particles = spray.instanceMatrix.array
    for (let j = 0; j < spray.count; j++) {
      const x = particles[16 * j + 12], z = particles[16 * j + 14]
      assert.ok(shoreline.distance(x, z) > 0)
      if (z > hull.position.z + 3 && x > .12) offTheMotor = true
    }
  }
  assert.ok(offTheMotor && geometry.drawRange.count > 0)
  wake.update(stern, idle, 1.5 + wakeLifetime, undefined, motor)
  assert.equal(spray.count, 0)
  assert.equal(geometry.drawRange.count, 0)
  shoreline.texture.dispose()
})
