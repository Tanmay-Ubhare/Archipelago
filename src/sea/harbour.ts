import { type Group, type Scene, Mesh, Material } from 'three'
import { Boundaries } from './collisions'
import { authorityFrame, labFrame, yardFrame, channel, destinations, lighthouseFrame, world, type Destination } from './world'
import { Geometry } from './geometry'
import { addIslands, coasts } from './islands'
import { shapeCoastalBanks } from './coastalBanks'
import { buildLandmarks } from './landmarks'
import { addCrossings, raceRails } from './crossings'
import { createWater } from './water'
import { addHomeJetty, homeDockCorner } from './homeJetty'
import { homeContactShading, shadeHomeDetail } from './homeShading'
import { addHomeVillage } from './homeVillage'
import { projectPort } from './projectPort'
import { addHomeLife, fishingSkiff } from './homeLife'
import { lighthouse } from './lighthouse'
import { observatory } from './observatory'
import { portAuthority } from './portAuthority'
import { gatePosts, gateZ, shipyard, yardBuoys } from './shipyard'
import { buoyStations, raceMark } from './routes'
import { floatingProps, wakeStrength } from './waterProps'
import type { Pose } from './simulation'

const paper = 0xfff2cf

export function addHarbour(scene: Scene, low = false) {
  const bounds = new Boundaries()
  const near = new Geometry(bounds)
  const far = new Geometry(bounds)
  const foliageWind = { value: 0 }
  const islands = addIslands(near, far, bounds, foliageWind, low)
  const coastalBanks = shapeCoastalBanks(bounds, low)
  const landmarks = buildLandmarks(bounds)
  // Keep the camera above the arch while sailing underneath it.
  const {footbridge}=landmarks
  scene.add(footbridge)
  const bridgeMaterials=new Set<Material>()
  footbridge.traverse(child=>{
    if(child instanceof Mesh && child.material instanceof Material)bridgeMaterials.add(child.material)
  })
  const jetty = new Geometry()
  addHomeJetty(jetty)
  const port = projectPort(bounds)
  const light = lighthouse(lighthouseFrame.collision(bounds), foliageWind, low)
  lighthouseFrame.mount(light.island)
  const lab = observatory(labFrame.collision(bounds),foliageWind,low)
  const stream=labFrame.point(54,-31.44)
  bounds.span(stream.x-3.39,stream.z-.91,stream.x+3.39,stream.z+.91,1.62)
  labFrame.mount(lab.island)
  const authority = portAuthority(authorityFrame.collision(bounds), foliageWind, low)
  authorityFrame.mount(authority.island)
  const yard = shipyard()
  yardFrame.mount(yard.island)
  const yardSkiff=(u:number,v:number,reverse=false)=>{
    const p=yardFrame.point(u,v)
    return fishingSkiff(bounds,p.x,p.z,1.55,reverse)
  }
  // The outside fingers have short berths. Put each bow line on the cross dock.
  const yardBoats=[yardSkiff(-78.4,-6.66,true),yardSkiff(-74.75,-6.04),yardSkiff(-59.12,-7.73)]
  const rowboat=labFrame.point(49.79,-22.14)
  const fishingBoats = [fishingSkiff(bounds,rowboat.x,rowboat.z,1.51),fishingSkiff(bounds,6.83,4.12),fishingSkiff(bounds,11.17,.45,1.1,true),
    fishingSkiff(bounds,-90.43,31.86,1.14,true),fishingSkiff(bounds,-83.57,31.3,1.14)]
  for(const skiff of fishingBoats)scene.add(skiff.boat,skiff.lines)
  const coastalSkiff = lighthouseFrame.point(-59.15,43.73)
  const dinghy = fishingSkiff(bounds,coastalSkiff.x,coastalSkiff.z,1.54,false,true)
  for (const dock of destinations) {
    if (dock.enabled) for (const rect of dock.boundaries.piers) bounds.rectangle(...rect)
  }
  const floating = floatingProps(scene)
  for(const u of gatePosts){
    const p=yardFrame.point(u,gateZ)
    bounds.rectangle(p.x-.71,p.z-.71,p.x+.71,p.z+.71)
  }
  for(const [u,v] of yardBuoys){
    const {x,z}=yardFrame.point(u,v)
    const float=new Geometry()
    float.post([0,-.26,0],[0,.35,0],.42,0xbf3f2f)
    float.post([0,.35,0],[0,.58,0],.36,paper)
    float.post([0,.58,0],[0,.97,0],.28,0xe44b32)
    float.rock([0,.98,0],[.24,.15,.24],0xde4327)
    floating.add(float.build('Slipway course buoy',false),x,z,.42,.14)
    bounds.circle(x,z,.42)
  }
  for(const [x,z] of [[34.8,-126.8],[40.3,-131.3]]){
    const buoy=new Geometry()
    buoy.post([0,-.21,0],[0,.29,0],.52,0xb14829)
    buoy.post([0,.29,0],[0,.43,0],.39,paper)
    buoy.post([0,.43,0],[0,.85,0],.26,0xc65230)
    buoy.post([0,.85,0],[0,1.14,0],.125,0xffc56b)
    floating.add(buoy.build('Patrol berth float',true),x,z,.52,.17)
    bounds.circle(x,z,.52)
  }
  for(const [x,z] of [[8.5,-64.55],[-25.55,-79.41]]){
    const mooring=new Geometry()
    mooring.post([0,-.23,0],[0,.25,0],.57,0x48565a)
    mooring.post([0,.25,0],[0,.34,0],.52,paper)
    for(const a of [-1,1])for(const b of [-1,1])
      mooring.post([a*.28,.33,b*.28],[a*.08,1.54,b*.08],.044,0x43484a)
    for(const h of [.55,.94,1.29])mooring.ring([0,h,0],[.52-h*.26,.52-h*.26,.36],0x383f42,[Math.PI/2,0,0])
    mooring.post([0,1.46,0],[0,1.64,0],.16,0xc45132)
    mooring.post([0,1.64,0],[0,1.87,0],.102,0xffd391)
    bounds.circle(x,z,.57)
    floating.add(mooring.build('Freight channel marker',true),x,z,.57,.17)
  }
  for (const {id,x,z,port:isPort} of buoyStations) {
      if(!destinations.find(d=>d.id===id)?.enabled)continue
      const color = isPort ? 0xdf482d : 0x128361
      const marker = new Geometry()
      marker.post([0, -0.2, 0], [0, 0.39, 0], 0.61, color)
      marker.post([0, 0.39, 0], [0, 1.61, 0], 0.21, paper)
      marker.post([0, 0.7, 0], [0, 1.08, 0], 0.225, color)
      marker.post([0, 1.53, 0], [0, 1.85, 0], 0.29, color)
      const buoy = marker.build('Channel buoy', z === channel.gates[0])
      floating.add(buoy,x,z,channel.buoyRadius,.23)
      bounds.circle(x, z, channel.buoyRadius)
  }
  const gate=new Geometry()
  const easternSpan=new Geometry()
  addCrossings(far,bounds,easternSpan)
  const villageBridge=easternSpan.build('Eastern village viaduct',true,.9)
  let villageBlend=0
  const spanMaterials=new Set<Material>()
  villageBridge.traverse(part=>{
    if(part instanceof Mesh && part.material instanceof Material)spanMaterials.add(part.material)
  })
  raceRails(gate,bounds)
  for (const side of [-1,1]) {
    const x=raceMark.x+side*6.3, z=raceMark.z
    const post=new Geometry()
    post.post([0,-.4,0],[0,1.8,0],.38,0xd5a65f)
    post.post([0,1.2,0],[0,1.62,0],.4,side<0?0xd25a37:0xf4e9ce)
    floating.add(post.build('Race entrance marker',false),x,z,.4,.13)
    bounds.circle(x,z,.4)
    gate.post([x,.1,raceMark.z],[x,4.71,raceMark.z],.4,0xc83426)
    gate.post([x,4.69,raceMark.z],[x,4.89,raceMark.z],.23,0xffc14b)
  }
  for(let j=0;j<2;j++)for(let i=0;i<28;i++)gate.box(
    [raceMark.x+(i-13.5)*.45,3.99+j*.45,raceMark.z],[.45,.45,.075],(i+j)%2?paper:0x14353e)
  gate.box([raceMark.x,4.96,raceMark.z],[13.45,.61,.88],0xe24529)
  bounds.span(raceMark.x-6.3,raceMark.z-.04,raceMark.x+6.3,raceMark.z+.04,3.76)
  const shore = near.build('Home shore', true, .94)
  const village = addHomeVillage(shore)
  const life = addHomeLife(village.ground, bounds, low)
  const homeJetty = jetty.build('Fishing jetty', true, .63)
  homeJetty.add(homeDockCorner())
  shadeHomeDetail(homeJetty)
  scene.add(homeContactShading(village.ground), village.roofDetail)
  const obstacles = [
    shore,
    homeJetty, gate.build('Chequered race gate',false),
    far.build('Distant coast', true, .90),
    villageBridge,
    coastalBanks.terrain,
    landmarks.coast,
    port.quay,
    light.island,
    lab.island,
    authority.island,
    yard.island,
    ...village.buildings,
    ...life.obstacles,
  ]
  const water = createWater(coasts, low, obstacles)
  water.bindBeach([...islands.trunks, ...coastalBanks.terrain.children, ...shore.children,
    ...light.point.children, ...authority.island.children, ...lab.terrain.children])
  scene.add(water.mesh, ...obstacles, coastalBanks.planting, ...islands.trunks, islands.canopies, ...life.objects, ...port.details)
  scene.add(dinghy.boat,dinghy.lines)
  for(const boat of yardBoats)scene.add(boat.boat,boat.lines)
  // Keep nearDetails clear of box/dock artifacts; procedural bedFragment shaders draw coral shelves.
  const nearDetails: { x: number; z: number; yaw: number; model?: Group }[] = []
  function detail(spot: typeof nearDetails[number], visible: boolean) {
    if (spot.model) spot.model.visible = visible
  }
  const skiffs=[dinghy,...yardBoats,...fishingBoats]
  const fallback:Pose={x:0,z:0,yaw:0}
  return {
    floating,
    // Fade the foreground arch only during the stationary market view.
    frameVillage(blend:number){
      if(blend===villageBlend)return
      villageBlend=blend
      villageBridge.visible=blend<.999
      for(const material of spanMaterials){
        material.opacity=1-blend
        if(material.transparent!==(blend>0)){
          material.transparent=blend>0
          material.depthWrite=blend===0
          material.needsUpdate=true
        }
      }
    },
    office:light.office,
    pavilion:lab.pavilion,
    careerPavilion:authority.pavilion,
    yardPavilion:yard.pavilion,
    async prepare(dock: Destination) {
      // All built harbours currently load with the scene.
      const asset = dock.id === 'home' ? homeJetty : dock.id === 'projects' ? port.quay :
        dock.id === 'lighthouse' ? light.island : dock.id === 'technology' ? lab.island :
        dock.id === 'experience' ? authority.island : dock.id === 'open-source' ? yard.island : undefined
      if (!asset || asset.parent !== scene || !asset.visible) throw Error('Missing harbour')
      for(const spot of nearDetails)if(Math.hypot(spot.x-dock.spawn.x,spot.z-dock.spawn.z)<40)detail(spot,true)
    },
    bounds, obstacles: [...obstacles, ...islands.trunks], sample: water.sample, heightAt: water.heightAt, shoreline: water.shoreline,
    vegetation: { regions: [...islands.vegetation, ...coastalBanks.vegetation], wind: foliageWind },
    update(time: number, launch: Group, reduced = false, visual?: Group, pose?:Pose,speed=0,dt=0) {
      water.update(time, launch, reduced, visual)
      if(!pose){fallback.x=launch.position.x;fallback.z=launch.position.z;pose=fallback}
      const near=(x:number,z:number)=>Math.hypot(x-pose.x,z-pose.z)<59
      const seconds=reduced?0:time
      foliageWind.value=seconds
      landmarks.update(seconds,water.heightAt)
      const distance=Math.max(Math.abs(pose.z+15.92),Math.abs(pose.x)-5)
      const opacity=Math.max(.13,Math.min(1,(distance-2.7)/3.8))
      for(const material of bridgeMaterials){
        material.opacity=opacity
        if(material.transparent!==(opacity<1)){
          material.transparent=opacity<1
          material.depthWrite=opacity===1
          material.needsUpdate=true
        }
      }
      coastalBanks.update(pose.x,pose.z,seconds)
      if(near(0,-64))port.update(seconds,water.heightAt)
      const beacon = world.lighthouse.boundaries.land
      if(near(beacon.x,beacon.z))light.update(seconds)
      if(near(world.technology.focus.x,world.technology.focus.z))lab.update(seconds)
      const clock = world.experience.boundaries.land
      if(near(clock.x,clock.z))authority.update(seconds,water.heightAt)
      if(near(world['open-source'].focus.x,world['open-source'].focus.z))yard.update(seconds)
      for(const skiff of skiffs){
        const {x,z}=skiff.boat.position
        if(near(x,z))skiff.update(water.heightAt,reduced,time,dt,wakeStrength(pose,speed,x,z))
      }
      for(const spot of nearDetails)detail(spot,Math.hypot(spot.x-pose.x,spot.z-pose.z)<68)
      life.update(time, water.heightAt, reduced)
      floating.update(water.heightAt,time,reduced,pose)
    },
  }
}
