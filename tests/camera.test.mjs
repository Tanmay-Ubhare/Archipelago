import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerspectiveCamera, Vector3, Raycaster, Scene } from 'three'
import { createServer } from 'vite'
import { FollowCamera, frameHarbour } from '../src/sea/navigation/camera.ts'
import { channel } from '../src/sea/world/world.ts'
import { explorationSites, landmarks, slurperVortex } from '../src/sea/world/geography.ts'
import { Voyage, propulsion, steering, tick } from '../src/sea/navigation/simulation.ts'

const home = { x: 0, z: 0, yaw: 0 }
const open = () => {}
const direction = camera => camera.getWorldDirection(new Vector3())
const degrees = radians => radians * 180 / Math.PI
const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, `${a} vs ${b}`)

test('steering eases in and out, keeps reverse intuitive and widens the boosted circle', t => {
  const radii = []
  const { cruiseSpeed, boostSpeed, reverseSpeed } = propulsion
  for (const [speed, throttle, boost] of [[0,0,false], [cruiseSpeed,1,false], [boostSpeed,1,true], [-reverseSpeed,-1,false]]) {
    const boat = new Voyage()
    boat.speed = speed
    const input = { steer: 1, throttle, boost, brake: false }
    boat.advance(tick, input, open)
    const first = boat.yawRate
    assert.ok(first > 0 && degrees(first) < 11)
    for (let i = 0; i < 120; i++) boat.advance(tick, input, open)
    const rate = boat.yawRate
    if (speed >= 0) near(degrees(rate), speed === 0 ? steering.idleYaw : boost ? steering.boostYaw : steering.cruiseYaw, .001)
    assert.ok(rate > first && boat.pose.yaw > 0 && boat.renderSteer > .99)
    if (speed < 0) assert.ok(boat.pose.z > 0 && boat.pose.x < 0)
    radii.push(Math.abs(speed / rate))
    input.steer = 0
    boat.advance(tick, input, open)
    assert.ok(boat.yawRate < rate && boat.yawRate > 0)
    for (let i = 0; i < 60; i++) boat.advance(tick, input, open)
    assert.equal(boat.yawRate, 0)
    boat.reset()
    assert.equal(boat.renderSteer, 0)
  }
  assert.ok(radii[3] < radii[1] && radii[1] < radii[2])
  t.diagnostic(`Cruise / boost radii ${radii[1].toFixed(2)} / ${radii[2].toFixed(2)} m`)
})

test('manual bearing survives a full boat turn and resize until recenter, independent of reset', () => {
  const c = new PerspectiveCamera(), rig = new FollowCamera(c, [])
  rig.resize(1440, 900)
  const opening = c.position.clone()
  rig.orbit(320, -900)
  rig.zoom(-3000)
  rig.update(home, 0, 2, false)
  const held = direction(c)
  near(degrees(Math.asin(-held.y)), 25)
  near(c.position.length(), opening.length() * .55)
  rig.resize(390, 844)
  const boat = new Voyage()
  for (let i = 0; i < 480; i++) {
    const pose = boat.advance(tick, { throttle: 1, steer: 1, boost: false, brake: false }, open)
    rig.update(pose, boat.renderDrive.speed, tick, false)
    near(direction(c).distanceTo(held), 0)
    assert.ok(c.position.y > 1)
  }
  assert.ok(boat.pose.yaw > 2 * Math.PI)
  rig.resize(1440, 900)
  rig.orbit(0, 1000)
  rig.zoom(3000)
  rig.update(home, 0, 4, false)
  near(degrees(Math.asin(-direction(c).y)), 65)
  near(c.position.length(), opening.length() * 1.85)
  const pose = { x: 5, z: -20, yaw: Math.PI / 2 }
  rig.recenter()
  rig.update(pose, 0, 5, false)
  near(c.position.distanceTo(new Vector3(5 - opening.z, opening.y, -20 + opening.x)), 0)
  rig.reset()
  rig.update(home, 0, 0, false)
  near(c.position.distanceTo(opening), 0)
})

test('the crane sits west of the full 12 m channel at the project berth', () => {
  assert.equal(channel.crane.z, -64)
  assert.equal(channel.halfWidth, 6)
  assert.ok(channel.crane.x + channel.crane.baseWidth / 2 <= -channel.halfWidth)
  assert.deepEqual(channel.gates, [-18, -46])
})

test('portrait approach keeps the suspended cargo and the outer trolley on screen', () => {
  const camera = new PerspectiveCamera(74, 1, .35, 500)
  const rig = new FollowCamera(camera, [])
  rig.resize(390,844)
  for (const z of [-46,-54,-64,-65]) {
    rig.update({x:0,z,yaw:0},0,2,false)
    camera.updateMatrixWorld()
    for (const y of [2,17.2]) {
      const tip = new Vector3(channel.crane.x-10.5,y,channel.crane.z).project(camera)
      assert.ok(Math.abs(tip.x)<1 && Math.abs(tip.y)<1, JSON.stringify({z,y,tip}))
    }
  }
})

test('the Slurper and vortex fit in portrait after arriving from the west', () => {
  const camera = new PerspectiveCamera()
  const rig = new FollowCamera(camera, [])
  rig.resize(390, 844, true)
  const approach = explorationSites.slurper.anchor
  const stop = { x: approach.x + 9, z: approach.z, yaw: Math.PI / 2 }
  rig.reset(stop)
  for (let i = 0; i < 180; i++) rig.update(stop, 0, tick, false)
  camera.updateMatrixWorld()
  const {x,z}=landmarks.slurper.anchor
  for (const p of [
    new Vector3(x, 10.77, z), new Vector3(x - 5.3, 1.2, z),
    new Vector3(slurperVortex.x + slurperVortex.radius, 0, slurperVortex.z),
    new Vector3(stop.x, 0, stop.z),
  ]) {
    p.project(camera)
    assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, JSON.stringify(p))
  }
})

test('follow stays level through acceleration, turns and stopping at 30/60/120 fps', () => {
  const runs = [30, 60, 120].map(fps => {
    const boat = new Voyage()
    const camera = new PerspectiveCamera()
    const rig = new FollowCamera(camera, [])
    rig.resize(390, 844)
    const frames = []
    for (let i = 0; i < 7 * fps; i++) {
      const t = i / fps
      const pose = boat.advance(1 / fps, {
        steer: t >= 1 && t < 4 ? 1 : 0, throttle: 1, boost: t >= 2, brake: t >= 4,
      }, open)
      rig.update(pose, boat.renderDrive.speed, 1 / fps, false)
      camera.updateMatrixWorld()
      near(camera.matrixWorld.elements[1], 0)
      for (const end of [-2.4, 3.1]) {
        const p = new Vector3(pose.x - end * Math.sin(pose.yaw), .5, pose.z + end * Math.cos(pose.yaw)).project(camera)
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1)
      }
      if ((i + 1) % (fps / 10) === 0) frames.push(camera.position.clone())
    }
    assert.ok(frames[39].y > frames[0].y + .8)
    near(frames.at(-1).y, frames[0].y, .01)
    return frames
  })
  for (const frames of runs.slice(1)) {
    frames.forEach((p, i) => assert.ok(p.distanceTo(runs[0][i]) < .45))
  }
})

test('actual pier, cliff, palms and crane leave the launch visible during orbit and sailing', async t => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  t.after(() => vite.close())
  const { addHarbour } = await vite.ssrLoadModule('/src/sea/harbour.ts')
  const { obstacles, bounds } = addHarbour(new Scene())
  const camera = new PerspectiveCamera(74, 1, .35, 500)
  const rig = new FollowCamera(camera, obstacles)
  const ray = new Raycaster()
  function visible(pose) {
    const origin = new Vector3(pose.x, .55, pose.z)
    ray.set(origin, camera.position.clone().sub(origin).normalize())
    ray.far = origin.distanceTo(camera.position)
    assert.equal(ray.intersectObjects(obstacles).length, 0, JSON.stringify(pose))
    assert.ok(camera.position.y > .7)
    camera.updateMatrixWorld()
    for (const x of [-.8, .8]) for (const z of [-2.4, 3.1]) {
      const p = new Vector3(x, .5, z).applyAxisAngle(new Vector3(0,1,0), -pose.yaw)
      p.x += pose.x
      p.z += pose.z
      p.project(camera)
      assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, JSON.stringify({ pose, p }))
    }
  }
  rig.resize(390, 844)
  for (const [x, z] of [[0,0], [-2.5,0], [8,-24], [24,-48], [-38,-43], [0,-63.5]]) {
    const pose = { x, z, yaw: 0 }
    bounds.resolve({ ...pose }, pose)
    rig.reset()
    rig.update(pose, 0, 2, false)
    rig.orbit(0, -500)
    rig.zoom(2000)
    for (let i = 0; i < 180; i++) {
      rig.orbit(2 * Math.PI / 180 / .007, 0)
      rig.update(pose, 0, 1 / 30, false)
      visible(pose)
    }
  }
  rig.resize(1440, 900)
  for (const [x, z, drag] of [[-2.4, 4, 260], [24, -40, -185]]) {
    const boat = new Voyage()
    Object.assign(boat.pose, { x, z })
    boat.pause()
    rig.reset()
    rig.update(boat.pose, 0, 2, false)
    rig.orbit(drag, -200)
    for (let i = 0; i < 180; i++) {
      const pose = boat.advance(tick, { throttle: 1, boost: false, brake: false, steer: 0 }, bounds.resolve)
      rig.update(pose, boat.renderDrive.speed, tick, false)
      visible(pose)
    }
    assert.ok(boat.pose.z < z - 5)
  }
})

test('Home arrival frames the market, launch and channel before handing over to the helm', () => {
  for (const [width,height] of [[1440,900],[390,844]]) {
    const camera = new PerspectiveCamera(74,1,.35,500)
    const rig = new FollowCamera(camera,[])
    rig.resize(width,height,width<height)
    rig.showHarbour()
    rig.update(home,0,0,false)
    camera.updateMatrixWorld()
    for (const [x,y,z] of [[0,0,0],[-5.25,6,12.7],[0,4,-15.92],[-4.75,2.6,1.5]]) {
      const point = new Vector3(x,y,z).project(camera)
      assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1)
    }
    for (let i=0;i<120;i++) rig.update(home,2,1/60,false)
    assert.ok(camera.position.z > 20)
    near(camera.zoom,1)
  }
})

test('overhead framing shows the launch and jetty, then the crane on approach', () => {
  const camera = new PerspectiveCamera(74, 1, 0.35, 500)
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390], [1024, 768], [320, 568]]) {
    frameHarbour(camera, width, height)
    const size = `${width} × ${height}`
    const pitch = Math.asin(camera.position.y / camera.position.length()) * 180 / Math.PI
    assert.ok(pitch >= 51.99 && pitch <= 55.01, size)

    function visible(x, y, z) {
      const p = new Vector3(x, y, z).project(camera)
      const left = width * (1 + p.x) / 2
      const top = height * (1 - p.y) / 2
      const label = `${size} at (${x}, ${y}, ${z})`
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1, label)
      // Allow for the Return and Quick Portfolio controls on short screens.
      assert.ok(top >= 65 || (left > 127 && left < width - 161), label)
      return { left, top }
    }

    const origin = visible(0, 0, 0)
    assert.ok(Math.abs(origin.left / width - 0.5) < 0.001, size)
    assert.ok(Math.abs(origin.top / height - (width > height ? .605 : .58)) < .01, size)
    const hull = (visible(0, 0.83, 3.3).top - visible(0, 1.1, -3.3).top) / height
    assert.ok(hull >= .09 && hull <= .12, size)
    visible(channel.jetty.edge, 1, 0)
    visible(channel.jetty.edge, 1, -channel.jetty.length / 2)
    let previous = 0
    for (const depth of channel.gates) {
      visible(-channel.halfWidth, 1.85, depth)
      visible(channel.halfWidth, 1.85, depth)
      camera.position.z += depth - previous
      previous = depth
      camera.updateMatrixWorld()
    }
    const { x, z } = channel.crane
    visible(x, 1, z)
    visible(x - 5.2, 11, z)
    visible(x + 12.6, 11, z)
  }
})
