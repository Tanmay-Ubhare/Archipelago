import { type Group, type Scene } from 'three'
import { Boundaries } from './collisions'
import { authorityFrame, labFrame, yardFrame, channel, destinations, lighthouseFrame, world, type Destination } from './world'
import { Geometry } from './geometry'
import { addIslands, coasts } from './islands'
import { shapeCoastalBanks } from './coastalBanks'
import { explorationSites } from './geography'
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
import { shipyard } from './shipyard'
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
  const villagePier = new Geometry()
  const [pierWest,pierNorth,pierEast,pierSouth] = explorationSites.fishing.pier
  bounds.rectangle(pierWest,pierNorth,pierEast,pierSouth)
  villagePier.box([(pierWest+pierEast)/2,.95,(pierNorth+pierSouth)/2],
    [pierEast-pierWest,.28,pierSouth-pierNorth],0x966a45)
  for (const x of [pierWest+.25,(pierWest+pierEast)/2,pierEast-.25]) {
    for (const z of [pierNorth+.25,pierSouth-.25]) villagePier.post([x,-.9,z],[x,1.22,z],.14,0x604832)
  }
  const jetty = new Geometry()
  addHomeJetty(jetty)
  const port = projectPort()
  const tender = fishingSkiff(bounds,-11.5,-66,1.7)
  const light = lighthouse(lighthouseFrame.collision(bounds), foliageWind, low)
  lighthouseFrame.mount(light.island)
  const lab = observatory()
  labFrame.mount(lab.island)
  const authority = portAuthority(authorityFrame.collision(bounds), foliageWind, low)
  authorityFrame.mount(authority.island)
  const yard = shipyard()
  yardFrame.mount(yard.island)
  const service = authorityFrame.point(67.9,42.3)
  const serviceBoat = fishingSkiff(bounds,service.x,service.z,1.55)
  const yardBoat = fishingSkiff(bounds,-57.9,-32,1.55)
  const fishingBoats = [fishingSkiff(bounds,109.91,-26.6,1.36),fishingSkiff(bounds,119.94,-25,1.28,true),
    fishingSkiff(bounds,-90.43,31.86,1.14,true),fishingSkiff(bounds,-83.57,31.3,1.14)]
  for(const skiff of fishingBoats)scene.add(skiff.boat,skiff.lines)
  const coastalSkiff = lighthouseFrame.point(-59,52)
  const dinghy = fishingSkiff(bounds,coastalSkiff.x,coastalSkiff.z,1.54,true)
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
  const gate=new Geometry()
  addCrossings(far,bounds)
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
    coastalBanks.terrain,
    landmarks.coast,
    villagePier.build('Fishing Village landing', true, .68),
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
    ...light.island.children, ...authority.island.children])
  scene.add(water.mesh, ...obstacles, coastalBanks.planting, ...islands.trunks, islands.canopies, ...life.objects, ...port.details, tender.boat, tender.lines)
  scene.add(dinghy.boat,dinghy.lines)
  scene.add(serviceBoat.boat,serviceBoat.lines)
  scene.add(yardBoat.boat,yardBoat.lines)
  // Keep nearDetails clear of box/dock artifacts; procedural bedFragment shaders draw coral shelves.
  const nearDetails: { x: number; z: number; yaw: number; model?: Group }[] = []
  function detail(spot: typeof nearDetails[number], visible: boolean) {
    if (spot.model) spot.model.visible = visible
  }
  const skiffs=[tender,dinghy,serviceBoat,yardBoat,...fishingBoats]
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
    bounds, obstacles: [...obstacles, ...islands.trunks], sample: water.sample, heightAt: water.heightAt, shoreline: water.shoreline,
    vegetation: { regions: [...islands.vegetation, ...coastalBanks.vegetation], wind: foliageWind },
    update(time: number, launch: Group, reduced = false, visual?: Group, pose?:Pose,speed=0,dt=0) {
      water.update(time, launch, reduced, visual)
      if(!pose){fallback.x=launch.position.x;fallback.z=launch.position.z;pose=fallback}
      const near=(x:number,z:number)=>Math.hypot(x-pose.x,z-pose.z)<59
      const seconds=reduced?0:time
      foliageWind.value=seconds
      landmarks.update(seconds)
      coastalBanks.update(pose.x,pose.z,seconds)
      if(near(0,-64))port.update(seconds)
      const beacon = world.lighthouse.boundaries.land
      if(near(beacon.x,beacon.z))light.update(seconds)
      if(near(world.technology.focus.x,world.technology.focus.z))lab.update(seconds)
      const clock = world.experience.boundaries.land
      if(near(clock.x,clock.z))authority.update(seconds)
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
