import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene, Group } from 'three'
import { createServer } from 'vite'
import { Voyage, tick } from '../src/sea/navigation/simulation.ts'
import { Buoyancy, waveHeight } from '../src/sea/water/waves.ts'

const home = { x: 0, z: 0, yaw: 0 }
const idle = { throttle: 0, steer: 0, boost: false, brake: false }
const forward = { ...idle, throttle: 1 }
const near = (a, b, tolerance = 1e-7) => assert.ok(Math.abs(a - b) < tolerance, `${a} vs ${b}`)

test('known elevations at Home, along the route and at both buoy gates', () => {
  near(waveHeight(0, 0, 0), .0888839473)
  near(waveHeight(2, -3, 1.1), .0978923385)
  near(waveHeight(-6, -18, 2.2), .0355638002)
  near(waveHeight(6, -46, 3.3), .1930713000)
})

test('four supports follow the local axes and speed-dependent trim stays bounded', () => {
  const plane = new Buoyancy((x, z) => .1 + x * .04 - z * .08)
  plane.step(home, 0, 0, 0, 0)
  const pose = plane.interpolate(1)
  near(pose.heave, .1)
  near(pose.pitch, Math.atan(.08))
  near(pose.roll, Math.atan(.04))
  plane.step({ ...home, yaw: Math.PI / 2 }, 0, 0, 0, 0)
  plane.interpolate(1)
  near(pose.pitch, Math.atan(.04))
  near(pose.roll, Math.atan(-.08))
  const crest = new Buoyancy(() => .5)
  crest.step(home, 0, 0, 0, 0)
  near(crest.interpolate(1).heave, .22)
  const flat = new Buoyancy(() => 0)
  flat.step(home, 0, 1, 0, 0)
  near(flat.interpolate(1).roll, 0)
  for (let i = 1; i <= 60; i++) flat.step(home, 6 * i * tick, 1, i * tick, tick)
  assert.ok(flat.interpolate(1).pitch > .012 && flat.interpolate(1).roll < -.02)
  for (let i = 1; i <= 20; i++) flat.step(home, 6 - 9 * i * tick, 0, 1 + i * tick, tick)
  assert.ok(flat.interpolate(1).pitch < -.015)
})

test('sustained boost holds a little bow lift that settles after release', () => {
  const boat = new Voyage()
  const motion = new Buoyancy(() => 0)
  const advance = motion.step.bind(motion)
  const open = () => {}
  for (let i = 0; i < 240; i++) boat.advance(tick, { ...forward, boost: true }, open, advance)
  const lift = motion.interpolate(boat.alpha).pitch
  assert.ok(lift > .01 && lift < .02)
  for (let i = 0; i < 240; i++) boat.advance(tick, forward, open, advance)
  near(motion.interpolate(boat.alpha).pitch, 0, 1e-5)
})

test('a full idle cycle and driving sequence agree at 30, 60 and 120 fps, including reset', t => {
  const runs = [30, 60, 120].map(fps => {
    const boat = new Voyage()
    const motion = new Buoyancy()
    const advance = motion.step.bind(motion)
    advance(home, 0, 0, 0, 0)
    const results = []
    let maxError = 0
    function drive(input, seconds) {
      for (let i = 0; i < fps * seconds; i++) {
        const pose = boat.advance(1 / fps, input, () => {}, advance)
        const { heave, pitch, roll } = motion.interpolate(boat.alpha)
        const h = waveHeight(pose.x, pose.z, boat.renderTime)
        maxError = Math.max(maxError, Math.abs(heave - h))
        assert.ok(Math.abs(pitch) <= Math.PI / 30 && Math.abs(roll) <= Math.PI / 30)
        assert.ok(heave - .43 < h && heave + .58 > h)
        if ((i + 1) % (fps / 10) === 0) results.push([heave, pitch, roll])
      }
    }
    drive(idle, 4.4)
    drive(forward, 2)
    drive({ ...forward, boost: true, steer: 1 }, 1.5)
    drive({ ...idle, brake: true }, 2)
    drive({ ...idle, throttle: -1, steer: -1 }, 2)
    drive({ ...forward, boost: true }, 2)
    boat.reset()
    advance(boat.pose, 0, 0, boat.time, 0)
    const reset = motion.interpolate(boat.alpha)
    near(reset.heave, (waveHeight(0,-1.7,boat.time) + waveHeight(0,1.7,boat.time)
      + waveHeight(-.72,0,boat.time) + waveHeight(.72,0,boat.time)) / 4)
    t.diagnostic(`${fps} fps, peak centre waterline deviation ${maxError.toFixed(3)} m`)
    return results
  })
  for (const run of runs.slice(1)) run.forEach((row, i) => row.forEach((x, j) => near(x, runs[0][i][j])))
})

test('anchored buoys share water time and stay fixed horizontally, including reduced motion', async t => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  t.after(() => vite.close())
  const { addHarbour } = await vite.ssrLoadModule('/src/sea/harbour.ts')
  const { buoyStations } = await vite.ssrLoadModule('/src/sea/navigation/routes.ts')
  const { world } = await vite.ssrLoadModule('/src/sea/world/world.ts')
  const scene = new Scene(), launch = new Group()
  const harbour = addHarbour(scene)
  const buoys = scene.children.filter(o => o.name === 'Channel buoy')
  assert.equal(buoys.length, buoyStations.filter(buoy=>world[buoy.id].enabled).length)
  const anchors = buoys.map(b => b.position.clone())
  for (const time of [0, 1.1, 2.2, 3.3]) {
    harbour.update(time, launch)
    buoys.forEach(({ position: p }, i) => {
      near(p.x, anchors[i].x)
      near(p.z, anchors[i].z)
      near(p.y, harbour.heightAt(p.x, p.z))
    })
    near(scene.getObjectByName('Lagoon').material.uniforms.seconds.value, time)
  }
  harbour.update(0, launch, true)
  for (const b of buoys) near(b.position.y, 0)
  assert.equal(scene.getObjectByName('Lagoon').material.uniforms.waveScale.value, 0)
})
