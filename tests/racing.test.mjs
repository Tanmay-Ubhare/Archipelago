import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

test('endurance circuit timing and gate order', async t => {
  const vite = await createServer({
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { EnduranceRace } = await vite.ssrLoadModule('/src/sea/racing/raceTiming.ts')
  const { lapLength, raceGrid, raceEntry, atDistance, raceMark, gates } = await vite.ssrLoadModule('/src/sea/racing/raceCourse.ts')
  assert.ok(lapLength > 320)
  assert.ok(raceGrid.x < raceMark.x && raceGrid.z === raceMark.z)
  assert.ok(atDistance(2).x > raceMark.x)
  const dt = 1 / 60
  function run(secondsPerLap) {
    const race = new EnduranceRace()
    let ticks = 0
    const step = d => race.step(atDistance(d), ++ticks * dt, dt)
    step(-.1)
    step(.1)
    return () => {
      for (let i = 1; i <= secondsPerLap * 60; i++)
        step(.1 + i * lapLength / (secondsPerLap * 60))
      return race.display()
    }
  }
  const fastLap = run(16)
  for (let lap = 1; lap <= 3; lap++) assert.doesNotMatch(fastLap().title, /Finished/)
  assert.match(fastLap().title, /Finished · 4 laps/)
  const slowLap = run(31)
  slowLap()
  assert.doesNotMatch(slowLap().title, /Finished/)
  assert.match(slowLap().title, /Finished · 3 laps/)

  const race = new EnduranceRace()
  let time = 1
  function cross(gate, dir) {
    for (const s of [-1, 1]) race.step({ x: gate.x + s * dir * .1, z: gate.z }, time += dt, dt)
  }
  cross(raceMark, -1)
  assert.equal(race.display().target, 0)
  cross(raceMark, 1)
  cross(gates[2], -1)
  assert.equal(race.display().target, 1)
  cross(gates[1], 1)
  assert.equal(race.display().target, 1)
  cross(gates[1], -1)
  assert.equal(race.display().target, 2)
  race.step(raceMark, time, 0)
  assert.equal(race.display(), undefined)
  cross(raceMark, 1)
  race.step({ x: raceEntry.x+16, z: raceEntry.z }, time += dt, dt)
  assert.equal(race.display(), undefined)
})
