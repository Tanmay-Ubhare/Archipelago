import { type Group, type Scene } from 'three'
import { Boundaries } from './collisions'
import { channel, destinations, type Destination } from './world'
import { Geometry } from './geometry'
import { addIslands, coasts } from './islands'
import { createWater } from './water'
import { addHomeJetty } from './homeJetty'
import { addHomeVillage } from './homeVillage'
import { projectPort } from './projectPort'
import { addHomeLife, fishingSkiff } from './homeLife'
import { lighthouse } from './lighthouse'
import { observatory } from './observatory'
import { portAuthority } from './portAuthority'
import { shipyard } from './shipyard'
import { buoyStations } from './routes'
import { floatingProps, wakeStrength } from './waterProps'
import type { Pose } from './simulation'

const paper = 0xfff2cf

export function addHarbour(scene: Scene) {
  const bounds = new Boundaries()
  const near = new Geometry(bounds)
  const far = new Geometry(bounds)
  const palms = addIslands(near, far, bounds)
  const jetty = new Geometry()
  addHomeJetty(jetty)
  const port = projectPort()
  const tender = fishingSkiff(bounds,-11.5,-66,1.7)
  const light = lighthouse(bounds)
  const lab = observatory()
  const authority = portAuthority(bounds)
  const yard = shipyard()
  const serviceBoat = fishingSkiff(bounds,67.9,42.3,1.55)
  const yardBoat = fishingSkiff(bounds,-57.9,-13,1.55)
  const dinghy = fishingSkiff(bounds,-59,52,1.54)
  for (const dock of destinations) {
    if (dock.enabled) for (const rect of dock.boundaries.piers) bounds.rectangle(...rect)
  }
  const floating = floatingProps(scene)
  const mooring = new Geometry()
  mooring.post([0,-.22,0],[0,.22,0],.39,0xd8552b)
  mooring.post([0,.22,0],[0,.32,0],.33,paper)
  mooring.ring([0,.37,0],[.12,.12,.32],0x263941)
  const float = mooring.build('Mooring float',true)
  bounds.circle(12,-70,.39)
  floating.add(float,12,-70,.39,.17)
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
  const water = createWater(coasts)
  const shore = near.build('Home shore', true)
  const village = addHomeVillage(shore)
  const life = addHomeLife(village.ground, bounds)
  const homeJetty = jetty.build('Fishing jetty', true, .72)
  const obstacles = [
    shore,
    homeJetty,
    far.build('Distant coast', false),
    port.quay,
    light.island,
    lab.island,
    authority.island,
    yard.island,
    ...village.buildings,
    ...life.obstacles,
  ]
  scene.add(water.mesh, ...obstacles, ...palms, ...life.objects, ...port.details, tender.boat, tender.lines)
  scene.add(dinghy.boat,dinghy.lines)
  scene.add(serviceBoat.boat,serviceBoat.lines)
  scene.add(yardBoat.boat,yardBoat.lines)
  // Submerged rock shelves reuse the existing shores without adding land.
  const nearDetails = [
    {x:-36,z:23,model:undefined as Group|undefined},
    {x:27,z:-9,model:undefined as Group|undefined},
    {x:-46,z:48,model:undefined as Group|undefined},
  ]
  function detail(spot:typeof nearDetails[number],visible:boolean) {
    if(visible&&!spot.model){
      const reef=new Geometry()
      for(let i=0;i<8;i++){
        const a=i*2.4,r=.4+i*.17
        reef.rock([spot.x+Math.cos(a)*r,-.83-i%3*.12,spot.z+Math.sin(a)*r],
          [.52,.44,.39],i%2?0x676357:0x88775c,[.3,a,.15])
      }
      spot.model=reef.build('Submerged rock shelf',false)
      scene.add(spot.model)
    }
    if(spot.model)spot.model.visible=visible
  }
  const skiffs=[tender,dinghy,serviceBoat,yardBoat]
  const fallback:Pose={x:0,z:0,yaw:0}
  return {
    floating,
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
    bounds, obstacles: [...obstacles, ...palms], sample: water.sample, heightAt: water.heightAt,
    update(time: number, launch: Group, reduced = false, visual?: Group, pose?:Pose,speed=0,dt=0) {
      water.update(time, launch, reduced, visual)
      if(!pose){fallback.x=launch.position.x;fallback.z=launch.position.z;pose=fallback}
      const near=(x:number,z:number)=>Math.hypot(x-pose.x,z-pose.z)<59
      const seconds=reduced?0:time
      if(near(0,-64))port.update(seconds)
      if(near(-74,46))light.update(seconds)
      if(near(56,-42))lab.update(seconds)
      if(near(86,35))authority.update(seconds)
      if(near(-64,-10))yard.update(seconds)
      for(const skiff of skiffs){
        const {x,z}=skiff.boat.position
        if(near(x,z))skiff.update(water.heightAt,reduced,time,dt,wakeStrength(pose,speed,x,z))
      }
      for(const spot of nearDetails)detail(spot,Math.hypot(spot.x-pose.x,spot.z-pose.z)<42)
      life.update(time, water.heightAt, reduced)
      floating.update(water.heightAt,time,reduced,pose)
      palms.forEach((palm, i) => {
        palm.rotation.z = 0.019 * Math.sin(time * 1.12 + i * 0.73)
        palm.rotation.x = 0.009 * Math.sin(time * 1.65 + i)
      })
    },
  }
}
