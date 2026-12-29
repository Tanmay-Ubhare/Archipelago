import type { Boundaries } from './collisions'
import type { Pose } from './simulation'
import { destinations, world, type DestinationId } from './world'
import { explorationSites } from './geography'

type Point = Readonly<Pick<Pose,'x'|'z'>>
const point = (x:number,z:number):Point => ({x,z})
const south = point(0,23)
const westernBend = point(-64,23)
const east = point(0,-9)
const observatoryBend = point(52,-9)
const basinNorth = point(0,-50)
const projectEast = point(29,-76)
const authorityApproach = point(61,-108)
const lighthouseBend = point(52,42)
const northReturn = point(58,-124)
const raceGate = point(-119,16)
const wreckMouth = point(-49,38)
const fishingMouth = point(79,5)
const mangroveSouth = explorationSites.mangroves.anchor
export const passages = [
  {id:'projects', points:[world.home.dock,basinNorth,world.projects.dock]},
  {id:'technology', points:[world.home.dock,east,observatoryBend,world.technology.dock]},
  {id:'experience', points:[basinNorth,projectEast,point(43,-94),authorityApproach,world.experience.dock]},
  {id:'open-source', points:[world.home.dock,south,point(-8,39),wreckMouth,westernBend,world['open-source'].dock]},
  {id:'lighthouse', points:[world.home.dock,south,point(28,29),lighthouseBend,world.lighthouse.dock]},
] as const

// The closed water circuit runs around the northern barriers and returns south
// between the west coast and the Shipyard ridge. Timed racing uses a later stage.
export const raceCircuit = [
  raceGate, point(-120,-18), point(-127,-56), point(-132,-105), point(-131,-140),
  point(-124,-153), point(-107,-161), point(-88,-160), point(-72,-149), point(-55,-141),
  point(-42,-142), point(-29,-153), point(-12,-162), point(9,-162), point(28,-154),
  point(48,-147), point(62,-149), point(77,-159), point(94,-162), point(106,-157),
  point(109,-146), point(101,-133), point(83,-126), northReturn, point(24,-125),
  point(-14,-124), point(-43,-125), point(-64,-116), point(-93,-110), point(-106,-101),
  point(-107,-73), point(-105,-41), point(-103,-10), point(-100,20), westernBend,
  point(-52,37), point(-52,50), point(-60,59), point(-81,64), point(-101,62),
  point(-112,54), point(-115,38), raceGate,
] as const
export const raceMark = point(-119.6,-4)

export const geographicRoutes = [
  {id:'race',points:raceCircuit},
  {id:'northern-connection',points:[authorityApproach,northReturn]},
  {id:'shipyard-connection',points:[westernBend,raceGate]},
  {id:'wreck',points:[westernBend,wreckMouth,explorationSites.wreck.anchor]},
  {id:'waterfall',points:[lighthouseBend,point(44,33),explorationSites.waterfall.anchor]},
  {id:'fishing',points:[observatoryBend,point(70,-8),fishingMouth,explorationSites.fishing.dock]},
  {id:'mangrove-shortcut',points:[fishingMouth,point(71,12),mangroveSouth,point(65,32),world.lighthouse.dock]},
] as const

// Orient red on port and green on starboard when inbound to the named harbour.
export const routeGates = [
  { id:'projects', x:0,z:-18,dx:0,dz:-1,span:6 },
  { id:'projects', x:0,z:-46,dx:0,dz:-1,span:6 },
  { id:'technology', x:34,z:-9,dx:1,dz:0,span:5.2 },
  { id:'experience', x:51,z:-100,dx:.8,dz:-.6,span:5.2 },
  { id:'open-source', x:-64,z:16,dx:0,dz:-1,span:5 },
  { id:'lighthouse', x:54,z:42,dx:1,dz:0,span:6.2 },
] as const

export const buoyStations = routeGates.flatMap(gate=>[-1,1].map(side=>({
  id:gate.id, x:gate.x-gate.dz*gate.span*side, z:gate.z+gate.dx*gate.span*side, port:side<0,
})))

const markedRoutes = [...passages,...geographicRoutes].map(route=>route.points)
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
export function planPassage(start:Point,id:DestinationId,bounds:Boundaries):readonly Point[] {
  const dock=destinations.find(d=>d.id===id&&d.enabled)
  if(!dock)return []
  if(clearLeg(start,dock.dock,bounds))return [dock.dock]
  const enabledDocks = new Set<Point>(destinations.filter(d=>d.enabled).map(d=>d.dock))
  const accessible=nodes.filter(node=>!destinations.some(d=>d.dock===node)||enabledDocks.has(node))
  const remaining=new Set(accessible)
  const costs=new Map<Point,number>()
  const next=new Map<Point,Point>()
  costs.set(dock.dock,0)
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
