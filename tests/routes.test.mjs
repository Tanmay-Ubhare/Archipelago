import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { Scene, Mesh } from 'three'

test('marked passages clear the hull and cached scenery survives repeated travel and a failed load',async t=>{
  const vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const {addHarbour}=await vite.ssrLoadModule('/src/sea/harbour.ts')
  const {sights,clearLeg,geographicRoutes,passages,raceCircuit,routeGates,planPassage}=await vite.ssrLoadModule('/src/sea/routes.ts')
  const {explorationSites}=await vite.ssrLoadModule('/src/sea/geography.ts')
  const {hull}=await vite.ssrLoadModule('/src/sea/collisions.ts')
  const {destinations,world}=await vite.ssrLoadModule('/src/sea/world.ts')
  const {prepareTravel}=await vite.ssrLoadModule('/src/sea/chart.ts')
  const scene=new Scene()
  const harbour=addHarbour(scene)
  await t.test('all four stone bridges have a two-way opening between their piers',async()=>{
    const {crossings}=await vite.ssrLoadModule('/src/sea/crossings.ts')
    assert.equal(crossings.length,4)
    for(const {from:[x,z],to:[ex,ez]} of crossings){
      const length=Math.hypot(ex-x,ez-z),dx=(ex-x)/length,dz=(ez-z)/length
      let gap=0,widest=0
      for(let s=0;s<=length;s+=.5){
        const a={x:x+dx*s-dz*4,z:z+dz*s+dx*4}
        const b={x:x+dx*s+dz*4,z:z+dz*s-dx*4}
        gap=clearLeg(a,b,harbour.bounds)&&clearLeg(b,a,harbour.bounds)?gap+.5:0
        widest=Math.max(gap,widest)
      }
      assert.ok(widest>=2,JSON.stringify({x,z,ex,ez,widest}))
    }
  })
  await t.test('every scenic viewpoint has a clear course from Home',()=>{
    for(const sight of sights){
      assert.ok(scene.getObjectByName(sight.name),sight.name)
      const path=planPassage(world.home.spawn,sight.id,harbour.bounds)
      assert.deepEqual(path.at(-1),sight.dock,sight.name)
      let start=world.home.spawn
      for(const end of path){
        assert.ok(clearLeg(start,end,harbour.bounds),sight.name)
        start=end
      }
    }
  })
  const fishing=explorationSites.fishing
  assert.equal(raceCircuit[0],raceCircuit.at(-1))
  assert.ok(harbour.bounds.clear(fishing.spawn,.24))
  assert.ok(harbour.bounds.clear(fishing.dock,.24))
  const [west,north,east,south]=fishing.pier
  assert.ok(!harbour.bounds.clear({x:(west+east)/2,z:(north+south)/2,yaw:0}))
  const beam=2*Math.max(...hull.map(([,right,radius])=>Math.abs(right)+radius))
  for(const trail of [...passages,...geographicRoutes])for(let i=1;i<trail.points.length;i++) {
    const a=trail.points[i-1],b=trail.points[i]
    // The opening jetty and the mangrove cut use the narrow allowance.
    // Test both headings and intermediate offsets through the water.
    const lanes=a===world.home.dock||trail.id==='mangrove-shortcut'?3:4
    const lateral=(lanes-1)*beam/2
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    const intervals=Math.ceil(2*lateral/.5)
    for(let j=0;j<=intervals;j++){
      const offset=lateral*(2*j/intervals-1)
      const dx=(a.z-b.z)*offset/length,dz=(b.x-a.x)*offset/length
      const start={x:a.x+dx,z:a.z+dz},end={x:b.x+dx,z:b.z+dz}
      assert.ok(clearLeg(start,end,harbour.bounds)&&clearLeg(end,start,harbour.bounds),JSON.stringify({id:trail.id,a,b,offset}))
    }
    if(i<trail.points.length-1) {
      for(let heading=0;heading<24;heading++) {
        assert.ok(harbour.bounds.clear({...b,yaw:heading*Math.PI/12},.24),JSON.stringify({id:trail.id,b,heading}))
      }
    }
  }
  for(const {x,z,dx,dz,span,id} of routeGates){
    // Keep seven metres of useful centerline approach between paired markers.
    for(const offset of [0,-Math.min(3.5,span-2.05),Math.min(3.5,span-2.05)]){
      const a={x:x-dz*offset,z:z+dx*offset}
      assert.ok(clearLeg({x:a.x-3.5*dx,z:a.z-3.5*dz},{x:a.x+3.5*dx,z:a.z+3.5*dz},harbour.bounds),JSON.stringify({id,x,z,offset}))
    }
  }
  for(const a of destinations.filter(d=>d.enabled))for(const b of destinations.filter(d=>d.enabled)){
    const path=planPassage(a.spawn,b.id,harbour.bounds)
    assert.ok(path.length,JSON.stringify([a.id,b.id]))
    assert.deepEqual(path.at(-1),b.dock)
    let previous=a.spawn
    for(const next of path){
      if(next.x!==previous.x||next.z!==previous.z)assert.ok(clearLeg(previous,next,harbour.bounds))
      previous=next
    }
  }
  await assert.rejects(prepareTravel('home',async()=>{throw Error('Unavailable on this attempt')},harbour.bounds),/Unavailable/)
  const sizes=[]
  for(let i=0;i<3;i++){
    for(const dock of destinations.filter(d=>d.enabled)){
      assert.equal(await prepareTravel(dock.id,harbour.prepare,harbour.bounds),dock)
    }
    const geometry=new Set()
    scene.traverse(node=>{if(node instanceof Mesh)geometry.add(node.geometry)})
    sizes.push(geometry.size)
  }
  assert.deepEqual(sizes,[sizes[0],sizes[0],sizes[0]])
  for(const dock of destinations.filter(d=>d.enabled)){
    let start=explorationSites.mangroves.anchor
    const path=planPassage(start,dock.id,harbour.bounds)
    assert.ok(path.length,dock.id)
    for(const point of path){
      assert.ok(clearLeg(start,point,harbour.bounds))
      start=point
    }
  }
  const {Boundaries}=await vite.ssrLoadModule('/src/sea/collisions.ts')
  const span=new Boundaries()
  span.span(-10,-22,10,-21,3.76)
  assert.ok(clearLeg(world.home.spawn,world.projects.dock,span))
  span.span(-10,-22,10,-21,1.32)
  assert.equal(clearLeg(world.home.spawn,world.projects.dock,span),false)
  span.rectangle(-4,-69,4,-59)
  assert.deepEqual(planPassage(world.home.spawn,'projects',span),[])
  const {dialTime}=await vite.ssrLoadModule('/src/sea/portAuthority.ts')
  assert.equal(dialTime(new Date(2026,1,1,12)),0)
  assert.equal(dialTime(new Date(2026,1,1,18)),360)
  assert.equal(planPassage(world.home.spawn,'secret',harbour.bounds).length,0)
})

test('a lightweight float moves along the contact normal, stays tethered and settles',async t=>{
  const vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const {FloatingBody,wakeStrength}=await vite.ssrLoadModule('/src/sea/waterProps.ts')
  const barrel=new FloatingBody(.72,-1.9,.52,1.55)
  const tether=new FloatingBody(.72,-1.9,.52,.23)
  const boat={x:0,z:0,yaw:0}
  barrel.step(boat,5,1/60)
  assert.ok(barrel.x>.72&&barrel.ripple>0&&barrel.tip>0)
  for(let i=0;i<240;i++)tether.step(boat,5,1/60)
  assert.ok(Math.hypot(tether.x-.72,tether.z+1.9)<=.2300001)
  for(let i=0;i<2800;i++)barrel.step({x:70,z:0,yaw:0},0,1/60)
  assert.ok(Math.hypot(barrel.x-.72,barrel.z+1.9)<.01&&barrel.ripple===0)
  assert.ok(wakeStrength(boat,7,1,3)>0)
  assert.equal(wakeStrength(boat,7,1,-3),0)
})
