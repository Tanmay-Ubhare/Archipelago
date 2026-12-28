import type { Boundaries } from './collisions'
import type { Pose } from './simulation'
import { destinations, world, type DestinationId } from './world'

type Point = Readonly<Pick<Pose,'x'|'z'>>
const point = (x:number,z:number):Point => ({x,z})
const south = point(0,23)
const lighthouseBend = point(0,46)
const westernBend = point(-64,23)
const east = point(0,-9)
const observatoryBend = point(52,-9)
const authorityBend = point(0,35)
export const passages = [
  {id:'projects', points:[world.home.dock,world.projects.dock]},
  {id:'technology', points:[world.home.dock,east,observatoryBend,world.technology.dock]},
  {id:'experience', points:[world.home.dock,south,authorityBend,world.experience.dock]},
  {id:'open-source', points:[world.home.dock,south,westernBend,world['open-source'].dock]},
  {id:'lighthouse', points:[world.home.dock,south,authorityBend,lighthouseBend,world.lighthouse.dock]},
] as const

// Orient red on port and green on starboard when inbound to the named harbour.
export const routeGates = [
  { id:'projects', x:0,z:-18,dx:0,dz:-1,span:6 },
  { id:'projects', x:0,z:-46,dx:0,dz:-1,span:6 },
  { id:'technology', x:34,z:-7,dx:1,dz:0,span:5.2 },
  { id:'experience', x:36,z:35,dx:1,dz:0,span:5.2 },
  { id:'open-source', x:-64,z:16,dx:0,dz:-1,span:5 },
  { id:'lighthouse', x:-29,z:46,dx:-1,dz:0,span:5 },
] as const

export const buoyStations = routeGates.flatMap(gate=>[-1,1].map(side=>({
  id:gate.id, x:gate.x-gate.dz*gate.span*side, z:gate.z+gate.dx*gate.span*side, port:side<0,
})))

const nodes = [...new Set(passages.flatMap(p=>[...p.points]))]
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const lanes=passages.flatMap(p=>p.points.slice(1).map((b,i)=>[p.points[i],b] as const))

// Sample in the direction of travel using the real hull and immutable shoreline.
export function clearLeg(a:Point,b:Point,bounds:Boundaries) {
  const length=distance(a,b), steps=Math.max(1,Math.ceil(length/.75))
  const pose={x:a.x,z:a.z,yaw:Math.atan2(b.x-a.x,a.z-b.z)}
  for(let i=0;i<=steps;i++){
    pose.x=a.x+(b.x-a.x)*i/steps
    pose.z=a.z+(b.z-a.z)*i/steps
    if(!bounds.clear(pose,.24))return false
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
      if(total>=(costs.get(neighbour)??Infinity))continue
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
  return route
}

export function distanceOnRoute(current:Point, route:readonly Point[], index:number) {
  let metres=distance(current,route[index])
  for(let i=index+1;i<route.length;i++)metres+=distance(route[i-1],route[i])
  return metres
}
