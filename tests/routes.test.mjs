import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'
import { Scene, Mesh } from 'three'

test('marked passages clear the hull and cached scenery survives repeated travel and a failed load',async t=>{
  const vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})
  t.after(()=>vite.close())
  const {addHarbour}=await vite.ssrLoadModule('/src/sea/harbour.ts')
  const {clearLeg,passages,routeGates,planPassage}=await vite.ssrLoadModule('/src/sea/routes.ts')
  const {destinations,world}=await vite.ssrLoadModule('/src/sea/world.ts')
  const {prepareTravel}=await vite.ssrLoadModule('/src/sea/chart.ts')
  const scene=new Scene()
  const harbour=addHarbour(scene)
  for(const trail of passages)for(let i=1;i<trail.points.length;i++) {
    const a=trail.points[i-1],b=trail.points[i]
    assert.ok(clearLeg(a,b,harbour.bounds),JSON.stringify([trail.id,a,b]))
    assert.ok(clearLeg(b,a,harbour.bounds),JSON.stringify([trail.id,b,a]))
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
