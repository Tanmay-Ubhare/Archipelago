import assert from 'node:assert/strict'
import test from 'node:test'
import { DataUtils, Scene } from 'three'
import { createServer } from 'vite'
import { channel, destinations, DockZones, world } from '../src/sea/world/world.ts'
import { tick, Voyage } from '../src/sea/navigation/simulation.ts'

test('registry has unique finite entries and only built docks can activate', () => {
  assert.equal(new Set(destinations.map(d => d.id)).size, destinations.length)
  assert.deepEqual(destinations.filter(d => d.enabled).map(d => d.id), ['home', 'projects', 'technology', 'experience', 'open-source', 'lighthouse'])
  for (const d of destinations) {
    assert.equal(world[d.id], d)
    assert.ok(d.name && d.contentId)
    for (const p of [d.position,d.dock,d.spawn,d.approach,d.direction,d.focus,d.marker]) {
      assert.ok(Object.values(p).every(Number.isFinite))
    }
    assert.equal(Math.hypot(d.direction.x, d.direction.z), 1)
    assert.ok(d.exitRadius > d.interactionRadius)
    assert.equal(new DockZones().update(d.dock), d.enabled ? d : undefined)
  }
})

test('nearest dock wins entry, stable ID breaks ties and exit hysteresis holds through overlap', () => {
  const a = world.home, b = { ...world.projects, dock: { x: 8, z: 0, yaw: 0 } }
  const zones = new DockZones([b,a])
  const at = x => zones.update({ x, z: 0 })
  assert.equal(at(-9.01), undefined)
  assert.equal(at(-9), a)
  assert.equal(at(-11.99), a)
  assert.equal(at(-12), undefined)
  assert.equal(at(4), a)
  assert.equal(at(8), a)
  assert.equal(at(12), b)
  assert.equal(at(20), undefined)
  assert.equal(at(5), b)
  b.enabled = false
  assert.equal(at(5), a)
})

test('live colliders clear each launch, full turning area, approaches and both crossings', async t => {
  const vite = await createServer({
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { addHarbour } = await vite.ssrLoadModule('/src/sea/harbour.ts')
  const { terrainSampler } = await vite.ssrLoadModule('/src/sea/terrain/terrainSampler.ts')
  const { planPassage, clearLeg } = await vite.ssrLoadModule('/src/sea/navigation/routes.ts')
  const scene = new Scene()
  const { bounds, vegetation } = addHarbour(scene)
  const { vegetationAssets } = await vite.ssrLoadModule('/src/sea/vegetation/vegetationAssets.ts')
  const retired = new Set(['mature-mangrove','mangrove-sapling','mossy-stump','cattail-patch','sea-grass'])
  const requiredPlants = Object.keys(vegetationAssets).filter(id=>!retired.has(id)).sort()
  const lowScene = new Scene()
  const lowVegetation = addHarbour(lowScene, true).vegetation
  for (const [worldScene, regions] of [[scene, vegetation.regions], [lowScene, lowVegetation.regions]]) {
    const specimens = regions.flat()
    assert.deepEqual([...new Set(specimens.map(plant => plant.id))].sort(), requiredPlants)
    assert.ok(specimens.every(plant => plant.matrix.elements.every(Number.isFinite)))
    for (const name of ['Mangrove Sanctuary','Mangrove shoals shoreline','Eastern mangrove bank shoreline']){
      assert.equal(worldScene.getObjectByName(name),undefined)
    }
    assert.equal(worldScene.getObjectByName('Jungle sanctuary ruins'), undefined)
    const stream = worldScene.getObjectByName('Alpine waterfall and meltwater stream')
    const ridge = worldScene.getObjectByName('Eastern highlands shoreline')
    ridge.geometry.computeBoundingBox()
    assert.ok(ridge.geometry.boundingBox.max.y > 36)
    const groundAt = terrainSampler(ridge, 50)
    const surface = stream.geometry.getAttribute('position')
    for (let i = 2; i < surface.count; i += 15) {
      const ground = groundAt(surface.getX(i), surface.getZ(i))
      assert.ok(!ground || ground.point.y < surface.getY(i), 'meltwater remains above its channel bed')
    }
    assert.ok(worldScene.getObjectByName('Submarine Base'))
    assert.ok(worldScene.getObjectByName('Naval west quay shoreline'))
    assert.ok(worldScene.getObjectByName('Naval east quay shoreline'))
  }
  const mask = scene.getObjectByName('Lagoon').material.uniforms.shore.value.image
  const { region } = await vite.ssrLoadModule('/src/sea/water/oceanFields.ts')
  const { geographyCoasts } = await vite.ssrLoadModule('/src/sea/world/geography.ts')
  const shoreDistance = (x, z) => DataUtils.fromHalfFloat(mask.data[
    Math.floor((z - region.z) / region.depth * mask.height) * mask.width +
    Math.floor((x - region.x) / region.width * mask.width)
  ])
  for (const x of [-99,-83,-66]) {
    assert.ok(shoreDistance(x,-128)<0, 'restored western plateau in shore mask')
    assert.equal(bounds.clear({x,z:-128,yaw:0}), false, 'restored western plateau blocks the hull')
  }
  const onNewLand = (x,z) => geographyCoasts.some(({outline})=>{
    let inside=false
    for(let i=0,j=outline.length-1;i<outline.length;j=i++) {
      const [ax,az]=outline[j], [bx,bz]=outline[i]
      if((az>z)!==(bz>z) && x<ax+(z-az)*(bx-ax)/(bz-az)) inside=!inside
    }
    return inside
  })
  for (const {id,boundaries} of [world.home,world.experience,world.lighthouse]) {
    const rim = boundaries.land.outline
    for (const [i, [x, z]] of rim.entries()) {
      const [xx, zz] = rim[(i + 1) % rim.length]
      assert.ok(bounds.footprints.some(e => e.beach && e.x === x && e.z === z &&
        e.dx === xx - x && e.dz === zz - z), id+' collision edge tracks the waterline')
      const dx = xx - x, dz = zz - z
      const offset = .42 / Math.hypot(dx, dz)
      const midX = (x + xx) / 2, midZ = (z + zz) / 2
      const outerX=midX+dz*offset, outerZ=midZ-dx*offset
      if (!onNewLand(outerX,outerZ)) assert.ok(shoreDistance(outerX,outerZ) > 0, id+' foam mask offshore')
      assert.ok(shoreDistance(midX - dz * offset, midZ + dx * offset) < 0, id+' foam mask inland')
    }
  }
  const clear = (from, to) => {
    const end = { ...to }
    bounds.resolve(from, end)
    assert.ok(Math.hypot(end.x - to.x, end.z - to.z) < 1e-6, JSON.stringify({from,to,end}))
  }
  for (const d of destinations.filter(d => d.enabled)) {
    assert.ok(d.boundaries.piers.length && d.boundaries.land)
    const { spawn, dock, approach, direction } = d
    const incoming = Math.atan2(direction.x, -direction.z)
    clear(spawn, { ...approach, yaw:spawn.yaw })
    clear({ ...approach, yaw:incoming }, { ...dock, yaw:incoming })
    clear(dock, dock)
    clear(spawn, spawn)
    // Each berth also has room to pivot the complete motor and hull in place.
    for (let i = 0; i < 72; i++) {
      const yaw = i * Math.PI / 36
      const pivot = { ...spawn, yaw }
      clear(pivot, pivot)
      const centre = { ...approach, yaw }
      clear(centre, centre)
      clear(centre, { x: approach.x + d.clearance*Math.sin(yaw), z: approach.z - d.clearance*Math.cos(yaw), yaw })
      for (const side of [-1, 1]) {
        const arc = { x: approach.x + side*d.clearance*Math.cos(yaw), z: approach.z + side*d.clearance*Math.sin(yaw), yaw }
        clear(arc, arc)
      }
    }
    const boat = new Voyage(spawn)
    const zones = new DockZones()
    const target = d === world.home ? world.projects : world.home
    assert.equal(zones.update(boat.pose),d)
    if(d.id!=='home' && d.id!=='projects') {
      for (const [start, end] of [[spawn, world.home], [world.home.spawn, d]]) {
        const route = planPassage(start, end.id, bounds)
        assert.deepEqual(route.at(-1), end.dock)
        let previous = start
        for (const point of route) {
          if (point.x !== previous.x || point.z !== previous.z) assert.ok(clearLeg(previous, point, bounds))
          previous = point
        }
      }
      const [west,north,east,south] = d.boundaries.piers[0]
      assert.equal(bounds.clear({x:(west+east)/2,z:(north+south)/2,yaw:0}),false)
      assert.equal(bounds.clear({...d.boundaries.land,yaw:0}),false)
      continue
    }
    let left = false
    while (boat.time < 11 && Math.abs(boat.pose.z - target.dock.z) > .14) {
      boat.advance(tick, { throttle:1, steer:0, brake:false, boost:false }, bounds.resolve)
      if (!zones.update(boat.pose)) left = true
    }
    assert.ok(left && Math.abs(boat.pose.z - target.dock.z) <= .14)
    assert.equal(zones.current, target)
    boat.reset()
    assert.deepEqual(boat.pose, spawn)
    assert.equal(zones.update(boat.pose), d)
  }
  // The former eastern studio and bridge are navigable again.
  clear({x:22,z:-54,yaw:0},{x:22,z:-74,yaw:0})
  assert.equal(new DockZones().update({x:22,z:-64}), undefined)
  assert.equal(channel.halfWidth * 2, 12)
  // Leave hull and buoy room on both edges of the marked fairway.
  for (let x = -3.5; x <= 3.5; x += .5) {
    clear({x,z:channel.gates[0],yaw:0}, {x,z:world.projects.dock.z,yaw:0})
  }
})

