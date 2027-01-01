import test from 'node:test'
import assert from 'node:assert/strict'
import { setStick } from '../src/sea/navigation/controls.ts'
import { propulsion, Voyage } from '../src/sea/navigation/simulation.ts'

test('stick uses a circular dead zone and continuous radial travel', () => {
  const axes = {}
  for (const [x,y] of [[0,0], [.08,.08], [-.12,0]]) {
    setStick(axes,x,y)
    assert.equal(Math.hypot(axes.steer, axes.throttle), 0)
  }
  setStick(axes,.56,0)
  assert.ok(Math.abs(axes.steer - .5) < 1e-9)
  setStick(axes,-3,-4)
  assert.equal(axes.throttle,.8)
  assert.ok(Math.abs(axes.steer + .6) < 1e-9)
})

test('partial travel limits speed, pulling back stops before reverse, brake wins', () => {
  const boat = new Voyage()
  const input = { boost:false, brake:false }
  const run = n => { while (n--) boat.advance(.1,input,()=>{}) }
  const near = expected => assert.ok(Math.abs(boat.speed - expected) < .001)
  setStick(input,0,-.56)
  run(40)
  near(propulsion.cruiseSpeed * .25)
  input.boost = true
  run(30)
  const partialBoost = propulsion.boostSpeed * .25
  near(partialBoost)
  setStick(input,0,1)
  run(3)
  assert.ok(boat.speed > 0 && boat.speed < partialBoost)
  run(40)
  near(-propulsion.reverseSpeed)
  setStick(input,0,.56)
  run(30)
  near(-propulsion.reverseSpeed * .25)
  input.brake = true
  run(5)
  near(0)
})
