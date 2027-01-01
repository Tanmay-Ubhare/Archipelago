import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, BoxGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { createServer } from 'vite'
import { FollowCamera } from '../src/sea/navigation/camera.ts'
import { Boundaries, limits } from '../src/sea/navigation/collisions.ts'
import { propulsion, tick, Voyage } from '../src/sea/navigation/simulation.ts'
import { Wake } from '../src/sea/water/wake.ts'

const idle = { throttle: 0, steer: 0, brake: false, boost: false }
const forward = { ...idle, throttle: 1 }
const reverse = { ...idle, throttle: -1 }
const boost = { ...forward, boost: true }
const water = new Boundaries()
const { cruiseSpeed, boostSpeed, reverseSpeed, acceleration, boostAcceleration, brakeDeceleration } = propulsion

function run(boat, input, seconds, world = water, fps = 60) {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    boat.advance(1 / fps, input, world.resolve)
  }
}

test('identical inputs at 30, 60 and 120 fps, capped catch-up and pause', () => {
  const runs = [30, 60, 120].map(fps => {
    const boat = new Voyage()
    run(boat, forward, 2, water, fps)
    run(boat, { ...boost, steer: 1 }, 1.5, water, fps)
    run(boat, { ...forward, steer: -1 }, 1, water, fps)
    run(boat, { ...boost, brake: true }, 2, water, fps)
    assert.equal(boat.speed, 0)
    return boat.pose
  })
  assert.deepEqual(runs[0], runs[1])
  assert.deepEqual(runs[1], runs[2])
  const boat = new Voyage()
  boat.advance(3, boost, water.resolve)
  assert.ok(Math.abs(boat.time - 6 * tick) < 1e-9)
  boat.advance(tick * 0.75, idle, water.resolve)
  const speed = boat.speed
  assert.ok(boat.power > 0 && boat.boost > 0)
  boat.pause()
  assert.deepEqual(boat.renderDrive, { speed, power: 0, boost: 0 })
  boat.advance(tick * 0.5, idle, water.resolve)
  assert.ok(Math.abs(boat.time - 6 * tick) < 1e-9)
  boat.advance(tick * 0.5, idle, water.resolve)
  assert.ok(boat.speed > 0 && boat.speed < speed)
})

test('braking overrides throttle, changing direction stops first, and coasting never reverses', () => {
  const boat = new Voyage()
  run(boat, { ...forward, brake: true }, 0.5)
  assert.equal(boat.pose.z, 0)
  run(boat, boost, 3)
  assert.ok(Math.abs(boat.speed - boostSpeed) < 1e-6)
  run(boat, forward, 0.5)
  assert.ok(boat.speed < boostSpeed && boat.speed > cruiseSpeed)
  run(boat, reverse, 0.5)
  assert.ok(boat.speed > 0)
  for (let i = 0; i < 120 && boat.speed > 0; i++) boat.advance(tick, reverse, water.resolve)
  assert.equal(boat.speed, 0)
  run(boat, { ...reverse, steer: -1 }, 2)
  assert.ok(boat.pose.yaw < 0 && Math.abs(boat.speed + reverseSpeed) < 1e-6)
  run(boat, idle, 3)
  assert.equal(boat.speed, 0)
})

test('throttle ramps, drag grows with speed and both directions pass through neutral', () => {
  const boat = new Voyage()
  const open = () => {}
  boat.advance(tick, forward, open)
  assert.ok(boat.power > 0 && boat.power < 1 && boat.speed < acceleration * tick)
  boat.advance(tick / 2, forward, open)
  assert.ok(Math.abs(boat.renderDrive.speed - boat.speed / 2) < 1e-9)
  boat.reset()
  let previous = 0
  for (const [input, limit, rate] of [[forward, cruiseSpeed, acceleration], [boost, boostSpeed, boostAcceleration], [forward, cruiseSpeed, acceleration]]) {
    for (let i = 0; i < 240; i++) {
      boat.advance(tick, input, open)
      assert.ok(Math.abs(boat.speed - previous) <= rate * tick + 1e-8)
      assert.ok(boat.speed <= Math.max(limit, previous) + 1e-8)
      previous = boat.speed
    }
    assert.ok(Math.abs(boat.speed - limit) < 1e-8)
  }
  boat.advance(tick, { ...boost, brake: true }, open)
  assert.ok(Math.abs(boat.speed - (cruiseSpeed - brakeDeceleration * tick)) < 1e-8)
  for (const input of [reverse, forward]) {
    let neutral = false
    for (let i = 0; i < 180; i++) {
      previous = boat.speed
      boat.advance(tick, input, open)
      assert.ok(previous * boat.speed >= 0)
      if (boat.speed === 0) neutral = true
      if (input === reverse) assert.ok(boat.speed >= -reverseSpeed && previous - boat.speed <= brakeDeceleration * tick + 1e-8)
    }
    assert.ok(neutral && boat.speed * input.throttle > 0)
  }
  const coast = speed => {
    boat.reset()
    boat.speed = speed
    boat.advance(tick, idle, open)
    const loss = speed - boat.speed
    for (let i = 0; i < 420; i++) boat.advance(tick, idle, open)
    assert.equal(boat.speed, 0)
    return loss
  }
  assert.ok(coast(boostSpeed) > coast(cruiseSpeed) && coast(cruiseSpeed) > coast(2))
})

test('idle steering pivots in place and low analogue throttle eases away from a berth', () => {
  const boat = new Voyage()
  run(boat, { ...idle, steer: 1 }, 1)
  assert.equal(boat.speed, 0)
  assert.equal(Math.hypot(boat.pose.x, boat.pose.z), 0)
  assert.ok(boat.pose.yaw > .35 && boat.pose.yaw < .46)
  run(boat, { ...forward, throttle: .3 }, 2)
  assert.ok(Math.abs(boat.speed - cruiseSpeed * .09) < .01)
})

test('30/60/120 fps agree through sustained boost, coast, reverse, brake and respawn', t => {
  const traces = [30, 60, 120].map(fps => {
    const boat = new Voyage()
    const trace = []
    const open = { resolve() {} }
    for (const [input, seconds] of [[forward, 3], [boost, 4], [forward, 3], [idle, 1],
      [{ ...reverse, steer: -1 }, 4], [{ ...forward, brake: true }, 1], [boost, 1], [idle, 5]]) {
      run(boat, input, seconds, open, fps)
      trace.push([boat.pose.x, boat.pose.z, boat.pose.yaw, boat.speed, boat.power, boat.boost])
    }
    for (const [i, target] of [cruiseSpeed, boostSpeed, cruiseSpeed, null, -reverseSpeed, 0, null, 0].entries()) {
      if (target !== null) assert.ok(Math.abs(trace[i][3] - target) < 1e-8)
    }
    run(boat, boost, 1, open, fps)
    boat.reset()
    assert.deepEqual(boat.renderDrive, { speed: 0, power: 0, boost: 0 })
    return trace
  })
  assert.deepEqual(traces[0], traces[1])
  assert.deepEqual(traces[1], traces[2])
  t.diagnostic('All eight timed checkpoints matched exactly')
})

test('boosted corners, tangential slide and the playable boundary', () => {
  const world = new Boundaries()
  world.rectangle(5, -15, 8, 0)
  world.rectangle(-5, -15, 8, -12)
  const boat = new Voyage()
  boat.pose.yaw = Math.PI / 4
  run(boat, boost, 1.6, world)
  const atContact = { ...boat.pose }
  run(boat, boost, 1, world)
  assert.ok(boat.pose.z < atContact.z - 0.1)
  run(boat, boost, 6, world)
  assert.ok(Math.abs(boat.pose.x - 3.113) < .01 && Math.abs(boat.pose.z + 10.113) < .01)
  assert.equal(boat.speed, 0)
  assert.ok(world.contactCount >= 2)
  run(boat, reverse, 1.5, world)
  assert.ok(boat.pose.x < 2 && boat.pose.z > -9)
  boat.reset()
  run(boat, boost, 20)
  assert.ok(boat.pose.z > limits[1] && boat.pose.z < limits[1]+4)
  run(boat, reverse, 105)
  assert.ok(boat.pose.z < limits[3] && boat.pose.z > limits[3]-5)
  const rock = new Boundaries()
  rock.circle(0, -25, 1.5)
  boat.reset()
  run(boat, boost, 4, rock)
  assert.ok(Math.abs(boat.pose.z + 21.03) < 0.01)
})

async function assemble(t) {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  t.after(() => vite.close())
  const { createLaunch } = await vite.ssrLoadModule('/src/sea/boat/index.ts')
  return createLaunch()
}

test('hull dimensions, steering, rocking and waterline wake origins', async t => {
  const { root, stern, update, resetFittings } = await assemble(t)
  const part = name => root.getObjectByName(name)
  const hull = new Box3().setFromObject(part('Visual hull'), true)
  const size = hull.getSize(new Vector3())
  t.diagnostic(`Hull length ${size.z.toFixed(3)} m, beam ${size.x.toFixed(3)} m`)
  assert.ok(Math.abs(size.z - 4.8) < 1e-5 && Math.abs(size.x - 1.9) < 1e-5)
  assert.ok(stern.every(anchor => anchor.position.z > hull.max.z))
  const pose = { x: 4, z: 7, yaw: Math.PI / 2 }
  const attitude = { heave: .08, pitch: .03, roll: -.05 }
  const drive = { speed: 8, power: 1, boost: 0 }
  update(pose, 1, drive, attitude, 1, tick, false)
  assert.equal(root.position.y, 0)
  assert.equal(part('Rocking assembly').position.y, attitude.heave)
  assert.equal(part('Rocking assembly').rotation.x, attitude.pitch)
  assert.equal(part('Rocking assembly').rotation.z, attitude.roll)
  assert.ok(part('Steering wheel').rotation.z < 0 && part('Engine pivot').rotation.y > 0)
  assert.ok(part('Propeller').rotation.z > 0)
  const vibration = Math.abs(part('Outboard').position.y)
  update(pose, 1, { ...drive, boost: 1 }, attitude, 1, tick, false)
  assert.ok(Math.abs(part('Outboard').position.y) > vibration)
  const wake = new Wake(propulsion.boostSpeed)
  wake.update(stern, drive, 1)
  const positions = wake.mesh.geometry.getAttribute('position')
  stern.forEach((anchor, i) => {
    assert.equal(anchor.parent, part('Rocking assembly'))
    const world = anchor.getWorldPosition(new Vector3())
    const centre = i * 5 + 2
    assert.ok(Math.abs(positions.getX(centre) - world.x) < 1e-5)
    assert.ok(Math.abs(positions.getZ(centre) - world.z) < 1e-5)
  })
  const forward = part('Forward fender')
  const aft = part('Aft fender')
  assert.ok(forward.rotation.z > aft.rotation.z && aft.rotation.z > 0)
  assert.ok(forward.rotation.z < -attitude.roll * 0.62)
  resetFittings()
  assert.equal(forward.rotation.z, 0)
  assert.equal(aft.rotation.x, 0)

  const propeller = part('Propeller')
  const forwardAngle = propeller.rotation.z
  update(pose, 1, { speed: -2, power: -1, boost: 0 }, attitude, 2, tick, false)
  assert.ok(propeller.rotation.z < forwardAngle)
  assert.ok(part('Engine pivot').rotation.y < 0 && part('Steering wheel').rotation.z < 0)

  update(pose, 0, drive, attitude, 2, tick, true)
  assert.equal(forward.rotation.z, 0)
  assert.equal(aft.rotation.x, 0)
  assert.equal(part('Rocking assembly').rotation.z, 0)
  assert.equal(part('Rocking assembly').position.y, 0)
})

test('camera orbits all quadrants, stays above water, zooms and resets with wake', async t => {
  const launch = await assemble(t)
  const camera = new PerspectiveCamera()
  const rig = new FollowCamera(camera, [])
  rig.resize(1440, 900)
  const origin = camera.position.clone()
  const boat = new Voyage()
  const wake = new Wake(propulsion.boostSpeed)
  const quadrants = new Set()
  for (let i = 0; i < 4; i++) {
    rig.orbit(Math.PI / 2 / 0.007, -1000)
    rig.update(boat.pose, 0, 1, false)
    quadrants.add([Math.sign(camera.position.x), Math.sign(camera.position.z)].join())
    assert.ok(camera.position.y > 0)
  }
  assert.equal(quadrants.size, 4)
  rig.zoom(-2000)
  rig.update(boat.pose, 0, 1, false)
  assert.ok(camera.position.length() < origin.length())
  rig.zoom(2000)
  rig.update(boat.pose, 0, 1, false)
  assert.ok(camera.position.length() > origin.length())
  for (let i = 0; i < 300; i++) {
    boat.advance(tick, forward, water.resolve)
    launch.update(boat.pose, 0, boat.renderDrive, { heave: 0, pitch: 0, roll: 0 }, boat.time, tick, false)
    wake.update(launch.stern, boat.renderDrive, boat.time)
  }
  assert.ok(wake.mesh.geometry.drawRange.count > 0)
  const stopped = { speed: 0, boost: 0, power: 0 }
  wake.update(launch.stern, stopped, boat.time + 2)
  assert.ok(wake.mesh.visible)
  wake.update(launch.stern, stopped, boat.time + 2.6)
  assert.equal(wake.mesh.geometry.drawRange.count, 0)
  wake.update(launch.stern, boat.renderDrive, boat.time + 3)
  boat.reset()
  wake.reset()
  rig.reset()
  rig.update(boat.pose, 0, 0, false)
  assert.ok(camera.position.distanceTo(origin) < 1e-8)
  assert.equal(wake.mesh.geometry.drawRange.count, 0)
  assert.deepEqual(boat.pose, { x: 0, z: 0, yaw: 0 })
  assert.deepEqual(boat.previous, boat.pose)
  assert.equal(boat.speed, 0)
})

test('camera retracts below an overhead span and restores its arm in open water', () => {
  const span = new Mesh(new BoxGeometry(80, 4, 1), new MeshBasicMaterial())
  span.position.set(0, 5.3, 6)
  const camera = new PerspectiveCamera()
  const rig = new FollowCamera(camera, [span])
  rig.resize(1440, 900)
  const openDistance = camera.position.length()
  const pose = { x: 0, z: 0, yaw: 0 }
  const origin = new Vector3(0, .55, 0)
  const arm = new Vector3()
  for (let i = 0; i < 60; i++) {
    rig.update(pose, 0, tick, false)
    arm.subVectors(camera.position, origin)
    const ray = new Raycaster(origin, arm.clone().normalize(), 0, arm.length())
    assert.equal(ray.intersectObject(span).length, 0)
  }
  assert.ok(camera.position.length() < 13)
  pose.x = 52
  rig.update(pose, 0, tick, false)
  for (let i = 0; i < 120; i++) rig.update(pose, 0, tick, false)
  assert.ok(Math.abs(camera.position.distanceTo(new Vector3(52, 0, 0)) - openDistance) < .04)
  assert.deepEqual(camera.up.toArray(), [0, 1, 0])
  span.geometry.dispose()
  span.material.dispose()
})

test('real harbour geometry leaves the 64 m crossing open and blocks docks, islands and buoys', async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  t.after(() => vite.close())
  const { addHarbour } = await vite.ssrLoadModule('/src/sea/harbour.ts')
  const scene = new Scene()
  const { bounds, obstacles } = addHarbour(scene)
  scene.updateMatrixWorld()
  const camera = new PerspectiveCamera()
  const rig = new FollowCamera(camera, obstacles)
  rig.resize(1440, 900)
  const opening = camera.position.clone()
  rig.update({ x: 0, z: 0, yaw: 0 }, 0, 1, false)
  assert.ok(camera.position.distanceTo(opening) < 1e-7)
  rig.orbit(-Math.PI * 1.25 / 0.007, -500)
  rig.update({ x: 0, z: 0, yaw: 0 }, 0, 1, false)
  assert.ok(camera.position.length() < opening.length(), 'retract in front of the home palm')
  const crossings = [30, 60].map(fps => {
    const boat = new Voyage()
    let frames = 0
    while (boat.pose.z > -64 && frames < 6 * fps) {
      boat.advance(1 / fps, forward, bounds.resolve)
      frames++
    }
    assert.ok(boat.pose.z <= -64 && boat.pose.x === 0)
    const elapsed = frames / fps
    t.diagnostic(`64 m from rest at ${fps} fps: ${elapsed.toFixed(3)} seconds`)
    assert.ok(elapsed >= 5 && elapsed <= 6)
    return elapsed
  })
  assert.ok(Math.abs(crossings[0] - crossings[1]) / crossings[1] <= .05)
  const boat = new Voyage()
  run(boat, forward, crossings[1], bounds)
  run(boat, boost, 3, bounds)
  assert.ok(Math.abs(boat.pose.z + 65.88) < .01)
  boat.reset()
  boat.pose.yaw = -Math.PI / 2
  run(boat, boost, 2, bounds)
  assert.ok(Math.abs(boat.pose.x + 1.53) < .01)
  boat.reset()
  boat.pose.yaw = Math.PI / 2
  run(boat, boost, 2, bounds)
  assert.ok(boat.pose.x < 15)
  boat.reset()
  boat.pose.x = 6
  run(boat, boost, 4, bounds)
  assert.ok(Math.abs(boat.pose.z + 14.92) < .01)
})
