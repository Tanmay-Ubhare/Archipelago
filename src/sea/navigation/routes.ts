import { raceCircuit, raceEntry, raceGrid } from '../racing/raceCourse'
export { raceCircuit, raceMark } from '../racing/raceCourse'
import type { Boundaries } from './collisions'
import type { Pose } from './simulation'
import { destinations, world } from '../world/world'
import { explorationSites, landmarks } from '../world/geography'

type Point = Readonly<Pick<Pose,'x'|'z'>>
const point = (x:number,z:number):Point => ({x,z})
const south=point(0,-24.5)
const basinNorth=point(0,-54)
const west=point(-63,1)
const east=point(43,-45)
const inlet=point(82,-47)
const beaconJunction=point(82,-6)
const authorityApproach=point(30,-98)
export const westernChannel=point(-105,-7)
export const passages = [
  {id:'projects',points:[world.home.dock,basinNorth,world.projects.dock]},
  {id:'technology',points:[basinNorth,east,inlet,point(91,-62),world.technology.approach,world.technology.dock]},
  {id:'experience',points:[basinNorth,point(30,-55),authorityApproach,point(30,-116),world.experience.dock]},
  {id:'open-source',points:[world.home.dock,south,point(-43,-24.5),point(-47,0),west,world['open-source'].dock]},
  {id:'lighthouse',points:[basinNorth,east,inlet,beaconJunction,world.lighthouse.dock]},
] as const

export const geographicRoutes = [
  {id:'race',points:raceCircuit},
  {id:'race-connection',points:[westernChannel,point(-112,-46),point(-133,raceEntry.z),raceEntry]},
  {id:'beacon-passage',points:[beaconJunction,point(81,23),point(81,55)]},
  {id:'wreck',points:[westernChannel,explorationSites.wreck.anchor]},
  {id:'waterfall',points:[inlet,point(69,-50),explorationSites.waterfall.anchor]},
  {id:'fishing',points:[inlet,point(86,-35),explorationSites.fishing.dock]},
  {id:'western-shortcut',points:[west,point(-87,-5),westernChannel]},
  {id:'northern-connection',points:[world.experience.dock,point(22,-118),point(18,-140),point(-12,-144)]},
] as const

export const routeGates = [
  {id:'projects',x:0,z:-18,dx:0,dz:-1,span:6},
  {id:'projects',x:0,z:-46,dx:0,dz:-1,span:6},
  {id:'technology',x:46,z:-45,dx:1,dz:0,span:5.2},
  {id:'experience',x:30,z:-94,dx:0,dz:-1,span:6},
  {id:'open-source',x:-64,z:-8,dx:0,dz:-1,span:7.5},
  {id:'lighthouse',x:82,z:-11,dx:0,dz:1,span:5.4},
] as const

export const buoyStations = routeGates.flatMap(gate=>[-1,1].map(side=>({
  id:gate.id, x:gate.x-gate.dz*gate.span*side, z:gate.z+gate.dx*gate.span*side, port:side<0,
})))

const markedRoutes: (readonly Point[])[] = [...passages,...geographicRoutes].map(route=>route.points)
// Sightseeing stops are open-water viewpoints, never interactive berths.
const viewpoints = {
  mill:explorationSites.ridge.anchor, mine:explorationSites.mine.anchor, base:explorationSites.submarine.anchor,
  fire:explorationSites.volcano.anchor, atoll:explorationSites.atoll.anchor, ruins:explorationSites.ruins.anchor,
  cove:explorationSites.wreck.anchor, fish:explorationSites.fishing.dock,
  falls:explorationSites.waterfall.anchor, race:raceGrid,
  slurper:explorationSites.slurper.anchor,
} satisfies Record<keyof typeof landmarks,Point>
export const sights=Object.entries(landmarks).map(([id,site])=>({
  ...site,id,dock:viewpoints[id as keyof typeof viewpoints],interactionRadius:4,
}))
const southernReach=point(13,44)
markedRoutes.push([west,point(-48,37),southernReach,viewpoints.ruins],[southernReach,viewpoints.slurper],
  [basinNorth,point(-28,-54),point(-33,-73),point(-39,-93),viewpoints.mine],
  [westernChannel,point(-104,-34),point(-105,-81),point(-105,-91),viewpoints.base])
const raceNodes=new Set<Point>(raceCircuit)
const nodes = [...new Set<Point>(markedRoutes.flat())]
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const lanes=markedRoutes.flatMap(points=>points.slice(1).map((b,i)=>[points[i],b] as const))

// Sample in the direction of travel using the real hull and immutable shoreline.
export function clearLeg(a:Point,b:Point,bounds:Boundaries,margin=.24) {
  const length=distance(a,b), steps=Math.max(1,Math.ceil(length/.75))
  const pose={x:a.x,z:a.z,yaw:Math.atan2(b.x-a.x,a.z-b.z)}
  for(let i=0;i<=steps;i++){
    pose.x=a.x+(b.x-a.x)*i/steps
    pose.z=a.z+(b.z-a.z)*i/steps
    if(!bounds.clear(pose,margin))return false
  }
  return true
}

// An offshore boat can join any visible station. Built passages connect the rest.
export function planPassage(start:Point,id:string,bounds:Boundaries):readonly Point[] {
  const dock=destinations.find(d=>d.id===id&&d.enabled) ?? sights.find(s=>s.id===id)
  if(!dock)return []
  if(clearLeg(start,dock.dock,bounds))return [dock.dock]
  const enabledDocks = new Set<Point>(destinations.filter(d=>d.enabled).map(d=>d.dock))
  const accessible=nodes.filter(node=>!destinations.some(d=>d.dock===node)||enabledDocks.has(node))
  const remaining=new Set(accessible)
  const costs=new Map<Point,number>()
  const next=new Map<Point,Point>()
  costs.set(dock.dock,0)
  if(!remaining.has(dock.dock)){
    for(const node of accessible){
      if(!clearLeg(node,dock.dock,bounds))continue
      costs.set(node,distance(node,dock.dock))
      next.set(node,dock.dock)
    }
  }
  while(remaining.size) {
    let here:Point|undefined
    let cost=Infinity
    for(const node of remaining){
      const candidate=costs.get(node)??Infinity
      if(candidate<cost){here=node;cost=candidate}
    }
    if(!here)break
    remaining.delete(here)
    for(const [a,b] of lanes) {
      // Plan the approach in the same direction as the lap, working backwards
      // from the starting grid. Return trips can leave by the shortest route.
      if(id==='race'&&a===here&&raceNodes.has(a)&&raceNodes.has(b))continue
      const neighbour=a===here?b:b===here?a:undefined
      if(!neighbour || !remaining.has(neighbour))continue
      const total=cost+distance(here,neighbour)
      if(total>=(costs.get(neighbour)??Infinity) || !clearLeg(neighbour,here,bounds))continue
      costs.set(neighbour,total)
      next.set(neighbour,here)
    }
  }
  let join:Point|undefined
  let best=Infinity
  for(const [node,cost] of costs) {
    const total=cost+distance(start,node)
    if(total<best&&clearLeg(start,node,bounds)){join=node;best=total}
  }
  // Leave an obstructed passage unarmed. The chart can remain open for another choice.
  const route:Point[]=[]
  for(let node=join;node;node=next.get(node))route.push(node)
  // A shortcut needs extra turning clearance so the bow never clips buoys or jetty corners.
  for(let i=0;i<route.length-2;i++){
    for(let j=route.length-1;j>i+1;j--){
      if(clearLeg(route[i],route[j],bounds,1.5)){route.splice(i+1,j-i-1);break}
    }
  }
  return route
}

export function distanceOnRoute(current:Point, route:readonly Point[], index:number) {
  let metres=distance(current,route[index])
  for(let i=index+1;i<route.length;i++)metres+=distance(route[i-1],route[i])
  return metres
}
