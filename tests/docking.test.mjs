import test from 'node:test'
import assert from 'node:assert/strict'
import { Docking } from '../src/sea/navigation/docking.ts'
import { Voyage, tick } from '../src/sea/navigation/simulation.ts'
import { world } from '../src/sea/world/world.ts'
import { Boundaries } from '../src/sea/navigation/collisions.ts'

const held = { throttle:1, steer:1, brake:false, boost:true }
const neutral = { throttle:0, steer:0, brake:false, boost:false }
function run(boat, dock, bounds, seconds, input = neutral, fps = 60) {
  for (let i = 0; i < fps * seconds; i++) boat.advance(1/fps, input, bounds.resolve, undefined, dock)
}

test('explicit docking, input lock, repeated close and stationary handoff at 30/60/120 Hz', () => {
  for (const fps of [30,60,120]) {
    const boat = new Voyage({ x:1, z:-56, yaw:.15 })
    const dock = new Docking(), bounds = new Boundaries()
    boat.speed = 8
    assert.equal(dock.begin(world.secret, boat.pose, boat.speed), false)
    assert.equal(dock.begin(world.home, boat.pose, boat.speed), false)
    for (let i = 0; i < 3; i++) {
      assert.equal(dock.begin(world.projects, boat.pose, boat.speed), true)
      assert.equal(dock.begin(world.projects, boat.pose, boat.speed), false)
      run(boat, dock, bounds, 3, held, fps)
      assert.equal(dock.mode, 'reading')
      assert.deepEqual(boat.pose, world.projects.dock)
      assert.deepEqual(boat.renderDrive, { speed:0, power:0, boost:0 })
      assert.equal(boat.yawRate, 0)
      dock.leave()
      dock.leave()
      assert.equal(dock.mode, 'undocking')
      run(boat, dock, bounds, 1, neutral, fps)
      assert.equal(dock.mode, 'exploring')
      assert.deepEqual(boat.pose, world.projects.dock)
    }
    run(boat,dock,bounds,1,{...neutral, throttle:-1})
    assert.ok(boat.pose.z > -63)
  }
})

test('cancellation and obstructed approaches stop at the last safe pose', () => {
  for (const blocked of [true,false]) {
    const boat = new Voyage({x:0,z:-56,yaw:0})
    const dock = new Docking(), bounds = new Boundaries()
    if (blocked) bounds.rectangle(-8,-61.01,8,-61)
    dock.begin(world.projects,boat.pose,0)
    run(boat,dock,bounds,.3)
    if (!blocked) dock.leave()
    run(boat,dock,bounds,3)
    assert.equal(dock.blocked,blocked)
    assert.equal(dock.mode,'exploring')
    assert.ok(boat.pose.z > -58.54 && bounds.clear(boat.pose))
    assert.equal(boat.speed,0)
  }
})

test('side entry joins the registered final approach and crosses the yaw seam smoothly', () => {
  const boat = new Voyage({x:4,z:-57,yaw:Math.PI*2-.3})
  const dock = new Docking(), bounds = new Boundaries()
  dock.begin(world.projects,boat.pose,boat.speed)
  let joined = false
  for (let i = 0; i < 240; i++) {
    boat.advance(tick,neutral,bounds.resolve,undefined,dock)
    if (Math.abs(boat.pose.x) < .01 && boat.pose.z > -57.5) joined = true
    assert.ok(Math.abs(boat.yawRate) < 1)
  }
  assert.ok(joined)
  assert.equal(dock.mode,'reading')
  assert.ok(Math.abs(Math.sin(boat.pose.yaw)) < 1e-6)
})
