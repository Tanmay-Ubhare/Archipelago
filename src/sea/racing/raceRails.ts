import { Geometry, type Point } from '../terrain/geometry'
import type { Boundaries } from '../navigation/collisions'
import { raceCircuit, raceEntry, railOffset, courseScale } from './raceCourse'

// A continuous inner row and a break in the outer row at the east entrance.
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
      if(side>0&&Math.abs(z-raceEntry.z)<7.2*courseScale&&x>raceEntry.x+4*courseScale)continue
      g.box([x,.26,z],[length/steps+.025,.69,.62],stripe++%2?0xfff5dd:0xd64335,[0,Math.atan2(-dz,dx),0])
      const end=(u:number):Point=>[a.x+dx*u,.25,a.z+dz*u]
      bounds?.outline([end(j/steps),end((j+1)/steps)],.31,false)
    }
  }
}
