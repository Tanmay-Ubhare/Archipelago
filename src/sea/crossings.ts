import { Geometry, type Point } from './geometry'
import type { Boundaries } from './collisions'
import { raceCircuit, raceEntry, railOffset, courseScale } from './raceCourse'

// Endpoints are inside the banks. Longer viaducts space their piers either
// side of the sailing lane. Each span has over three metres of headroom.
const villageViaduct = { from:[55,-11], to:[111,-31], spans:3 } as const
export const crossings = [
  { from:[-61,-112], to:[-70,-90], spans:1 },
  { from:[-35,-113], to:[-16,-93], spans:1 },
  { from:[-31,-132], to:[47,-133], spans:4 },
  villageViaduct,
] as const

export function addCrossings(coast:Geometry,bounds?:Boundaries,villageBridge=coast){
  const stone=0xb7afa0, trim=0xe3d5b9
  for(const crossing of crossings){
    const {from:[x,z],to:[ex,ez],spans}=crossing
    const g=crossing===villageViaduct?villageBridge:coast
    const distance=Math.hypot(ex-x,ez-z), segment=distance/spans
    const dx=(ex-x)/distance,dz=(ez-z)/distance,yaw=Math.atan2(-dz,dx)
    const p=(s:number,h:number,offset=0):Point=>[x+s*dx-offset*dz,h,z+s*dz+offset*dx]
    for(let i=0;i<=spans;i++){
      const s=i*segment
      const [u,,v]=p(s,0)
      g.beveledBox(p(s,1.39),[2.36,4.88,4.1],stone,[0,yaw,0])
      g.beveledBox(p(s,.35),[2.72,.74,4.52],0x918f85,[0,yaw,0])
      g.beveledBox(p(s,3.44),[2.68,.42,4.54],trim,[0,yaw,0])
      bounds?.outline([p(s-1.36,0,-2.26),p(s+1.36,0,-2.26),p(s+1.36,0,2.26),p(s-1.36,0,2.26)])
      if(i===spans)break
      const count=24
      for(let j=0;j<count;j++){
        const a=s+segment*j/count,b=s+segment*(j+1)/count
        const deck=(u:number)=>5.92+.77*Math.sin(Math.PI*u/distance)
        const arch=(u:number)=>3.45+2.07*Math.sqrt(Math.max(0,1-((u-s)*2/segment-1)**2))
        const ha=arch(a),hb=arch(b),da=deck(a),db=deck(b)
        const slope=Math.atan2(db-da,b-a)
        g.face(0x958c80,p(a,ha,-1.85),p(a,ha,1.85),p(b,hb,1.85),p(b,hb,-1.85))
        g.face(0xd1bc98,p(a,da,-2),p(b,db,-2),p(b,db,2),p(a,da,2))
        for(const side of [-1,1]){
          const w=side*1.85
          g.face(stone,p(a,ha,w),p(b,hb,w),p(b,db,w),p(a,da,w))
          const t=w*1.015
          g.face(j%2?trim:0xd1c5ad,p(a,ha,t),p(b,hb,t),p(b,hb+.38,t),p(a,ha+.38,t))
          g.box(p((a+b)/2,(da+db)/2+.21,w),[b-a+.02,.65,.32],stone,[0,yaw,slope])
          g.box(p((a+b)/2,(da+db)/2+.59,w),[b-a+.02,.14,.41],trim,[0,yaw,slope])
        }
      }
    }
    for(const [s,sign] of [[0,-1],[distance,1]]){
      const ridgeEnd=crossing===villageViaduct && s===0
      // Both western bridgeheads meet raised rail benches.
      const lowerMine=s===0 && crossing===crossings[0]
      const upperMine=s===0 && crossing===crossings[1]
      const steps=upperMine ? 7 : lowerMine||ridgeEnd ? 10 : 14
      const run=lowerMine ? .394 : .51
      for(let j=0;j<steps;j++){
        const y=5.93-j*.31
        g.box(p(s+sign*(j+.5)*run,y/2),[run+.01,y,3.95],j%2?stone:trim,[0,yaw,0])
      }
    }
  }
}

// A continuous inner row and a break in the outer row at the south entrance.
export function raceRails(g:Geometry,bounds?:Boundaries){
  // Intersect the offset segments at each turn so both rails meet cleanly.
  const count=raceCircuit.length-1
  function normal(i:number){
    const a=raceCircuit[i],b=raceCircuit[i+1]
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    return {x:(a.z-b.z)/length,z:(b.x-a.x)/length}
  }
  function corner(i:number,side:number){
    const a=normal((i+count-1)%count),b=normal(i%count),p=raceCircuit[i]
    const m=side*railOffset/(1+a.x*b.x+a.z*b.z)
    return {x:p.x+m*(a.x+b.x),z:p.z+m*(a.z+b.z)}
  }
  let stripe=0
  for(const side of [1,-1])for(let i=0;i<count;i++){
    const a=corner(i,side),b=corner(i+1,side),dx=b.x-a.x,dz=b.z-a.z
    const length=Math.hypot(dx,dz), steps=Math.max(1,Math.round(length/1.52))
    for(let j=0;j<steps;j++){
      const t=(j+.5)/steps,x=a.x+t*dx,z=a.z+t*dz
      if(side>0&&Math.abs(x-raceEntry.x)<7.2*courseScale&&z>raceEntry.z+4*courseScale)continue
      g.box([x,.26,z],[length/steps+.025,.69,.62],stripe++%2?0xfff5dd:0xd64335,[0,Math.atan2(-dz,dx),0])
      const end=(u:number):Point=>[a.x+dx*u,.25,a.z+dz*u]
      bounds?.outline([end(j/steps),end((j+1)/steps)],.31,false)
    }
  }
}
