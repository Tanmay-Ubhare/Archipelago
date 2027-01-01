import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { Scene } from 'three'

test('north-up chart, harbour loading, clearance and blocked travel', async t => {
  const vite = await createServer({
    server: { middlewareMode:true, watch:null, hmr:false, ws:false },
    optimizeDeps:{ noDiscovery:true },
  })
  t.after(() => vite.close())
  const { project, frame, prepareTravel, available, range, seascape } = await vite.ssrLoadModule('/src/sea/navigation/chart.ts')
  const { world, homeCoast } = await vite.ssrLoadModule('/src/sea/world/world.ts')
  const { addHarbour } = await vite.ssrLoadModule('/src/sea/harbour.ts')
  const scene = new Scene()
  const { bounds, prepare } = addHarbour(scene)
  const origin = project(world.home.dock)
  const north = project(world.projects.dock)
  const west = project({x:-64,z:0})
  assert.equal(origin.left, north.left)
  assert.ok(north.top < origin.top && west.left < origin.left)
  assert.ok(Math.abs((origin.top-north.top)*frame.height - (origin.left-west.left)*frame.width)<1e-8)
  assert.ok(seascape().includes(homeCoast.outline.join(' ')))
  assert.equal(range(world.home.spawn,world.projects),64)
  for (const id of ['secret','unknown']) {
    assert.equal(available(id),undefined)
    await assert.rejects(prepareTravel(id,prepare,bounds),/Unavailable/)
  }
  for (const id of ['projects','home','lighthouse','technology','experience','open-source','projects']) {
    const dock = await prepareTravel(id,prepare,bounds)
    assert.deepEqual(dock.spawn,world[id].spawn)
  }
  await assert.rejects(prepareTravel('home',async()=>{ throw Error('offline') },bounds),/offline/)
  await assert.rejects(prepareTravel('projects',prepare,{clear:()=>false}),/Unsafe/)
  scene.clear()
  await assert.rejects(prepareTravel('home',prepare,bounds),/Missing/)
})
