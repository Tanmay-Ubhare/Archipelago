import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3, Scene } from 'three'
import { FollowCamera } from '../src/sea/navigation/camera.ts'
import { createServer } from 'vite'
import { Boundaries, hull, safeSpawn } from '../src/sea/navigation/collisions.ts'
import { destinations, world } from '../src/sea/world/world.ts'
import { Voyage, propulsion, tick } from '../src/sea/navigation/simulation.ts'

const boost = { throttle: 1, steer: 0, boost: true, brake: false }
const reverse = { ...boost, throttle: -1, boost: false }
function sail(boat, bounds, input, seconds, fps = 60) {
  for (let i = 0; i < seconds * fps; i++) boat.advance(1 / fps, input, bounds.resolve)
}

test('final hull and steered motor fit the level collision body', async t => {
  const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, optimizeDeps: { noDiscovery: true } })
  t.after(() => vite.close())
  const { createLaunch } = await vite.ssrLoadModule('/src/sea/boat/index.ts')
  const { root, update } = createLaunch()
  const p = new Vector3()
  for (const steer of [-1, 0, 1]) {
    update(world.home.spawn, steer, { speed: 0, power: 0, boost: 0 }, { pitch: 0, roll: 0, heave: 0 }, 0, 0, false)
    root.updateMatrixWorld()
    for (const name of ['Visual hull', 'Outboard']) {
      let gap = -Infinity, worst
      root.getObjectByName(name).traverse(mesh => {
        if (!mesh.isMesh) return
        const vertices = mesh.geometry.attributes.position
        for (let i = 0; i < vertices.count; i++) {
          p.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld)
          let distance = Infinity
          for (const [forward, right, radius] of hull) {
            distance = Math.min(distance, Math.hypot(p.x - right, p.z + forward) - radius)
          }
          if (distance > gap) { gap = distance; worst = p.toArray() }
        }
      })
      assert.ok(Number.isFinite(gap) && gap <= 0, JSON.stringify({ name, steer, worst, gap }))
    }
  }
  assert.ok(Math.max(...hull.map(([f,,r]) => f + r)) <= 2.5)
  assert.ok(Math.max(...hull.map(([,s,r]) => Math.abs(s) + r)) <= 1.05)
})

test('thin pier and corner contacts are stable through capped stalls and 30/60/120 Hz', () => {
  const traces = [30,60,120].map(fps => {
    const bounds = new Boundaries()
    bounds.rectangle(5,-15,5.01,2)
    bounds.rectangle(-5,-12.01,8,-12)
    const boat = new Voyage({ x:0, z:0, yaw:Math.PI/4 })
    boat.speed = propulsion.boostSpeed
    sail(boat,bounds,boost,.3,fps)
    boat.advance(2,boost,bounds.resolve)
    assert.ok(boat.speed > 3 && boat.pose.x < 3.12)
    const slide = boat.pose.z
    sail(boat,bounds,boost,4,fps)
    assert.ok(boat.pose.z < slide - 3 && bounds.clear(boat.pose))
    assert.equal(boat.speed,0)
    const contacts = bounds.contacts.slice(0,bounds.contactCount)
    assert.ok(contacts.some(c => c.nx < -.99) && contacts.some(c => c.nz > .99))
    sail(boat,bounds,reverse,2,fps)
    assert.ok(boat.pose.x < 1 && boat.pose.z > -8)
    return boat.pose
  })
  assert.deepEqual(traces[0],traces[1])
  assert.deepEqual(traces[0],traces[2])
})

test('head-on shore resistance, long contact, reverse off rocks and turning in a narrow channel', () => {
  const coast = new Boundaries()
  coast.shore([[-12,0,-10],[12,0,-10],[12,0,-22],[-12,0,-22]])
  const boat = new Voyage()
  boat.speed = propulsion.boostSpeed
  sail(boat,coast,boost,.3)
  assert.ok(boat.pose.z < -6 && boat.speed > propulsion.boostSpeed * .9)
  sail(boat,coast,boost,12)
  assert.ok(coast.clear(boat.pose) && Math.abs(boat.pose.z + 7.46) < .001)
  assert.equal(boat.speed,0)
  const rock = new Boundaries()
  rock.circle(0,-12,1.1)
  boat.reset()
  sail(boat,rock,boost,4)
  assert.equal(boat.speed,0)
  sail(boat,rock,reverse,2)
  assert.ok(boat.pose.z > -6 && boat.speed < -2)
  const narrow = new Boundaries()
  narrow.rectangle(-6,-20,-3.5,20)
  narrow.rectangle(3.5,-20,6,20)
  boat.reset()
  for (let i = 0; i < 900; i++) {
    boat.advance(tick,{...boost, throttle:0, steer:1},narrow.resolve)
    assert.ok(narrow.clear(boat.pose))
  }
  assert.ok(boat.pose.yaw > Math.PI * 2)
})

test('real shore and recovery reject obstructed interiors, disabled berths and blocked departures', async t => {
  const vite = await createServer({ server: { middlewareMode: true, watch: null, ws: false }, optimizeDeps: { noDiscovery: true } })
  t.after(() => vite.close())
  const { addHarbour } = await vite.ssrLoadModule('/src/sea/harbour.ts')
  const { bounds, obstacles } = addHarbour(new Scene())
  const boat = new Voyage({ x:0, z:5, yaw:Math.PI/2 })
  sail(boat,bounds,boost,6)
  assert.ok(boat.pose.x < 13 && bounds.clear(boat.pose))
  const stuck = { x:0, z:-75, yaw:0 }
  assert.equal(bounds.clear(stuck),false)
  const spawn = safeSpawn(stuck,destinations,bounds)
  assert.deepEqual(spawn,world.projects.spawn)
  const camera = new PerspectiveCamera(74, 1, .35, 500)
  const follow = new FollowCamera(camera, obstacles)
  const wall = { x:0, z:-65.88, yaw:0 }
  for (const [width, height] of [[960,600],[390,844]]) {
    follow.resize(width,height)
    for (const pose of [wall, spawn]) {
      follow.reset(pose)
      follow.update(pose,0,tick,false)
      camera.updateMatrixWorld()
      for (const z of [-2.4,3.17]) {
        const p = new Vector3(0,.6,pose.z + z * Math.cos(pose.yaw)).project(camera)
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, JSON.stringify({width,pose,p}))
      }
    }
  }
  boat.reset(spawn)
  assert.equal(boat.yawRate,0)
  assert.equal(boat.renderSteer,0)
  assert.equal(boat.speed,0)
  sail(boat,bounds,boost,1)
  assert.ok(boat.pose.z > -61 && bounds.clear(boat.pose))
  assert.equal(safeSpawn(stuck,[world.secret,world.home],bounds),world.home.spawn)
  bounds.circle(0,-57,.5)
  // The relocated clock tower is the closest remaining harbour to the quay.
  assert.equal(safeSpawn(stuck,destinations,bounds),world.experience.spawn)
  bounds.circle(world.experience.spawn.x,world.experience.spawn.z,.5)
  assert.equal(safeSpawn(stuck,destinations,bounds),world.home.spawn)
  bounds.rectangle(-10,-10,10,10)
  for (const id of ['open-source','technology','lighthouse']) {
    const { spawn } = world[id]
    assert.equal(safeSpawn(stuck,destinations,bounds),spawn)
    bounds.circle(spawn.x,spawn.z,.5)
  }
  assert.equal(safeSpawn(stuck,destinations,bounds),undefined)
})
