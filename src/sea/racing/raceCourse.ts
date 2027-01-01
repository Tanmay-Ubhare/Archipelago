// Model coordinates keep the pit buildings and shore pieces aligned. The guide and timing
// sample the same rounded course, including the two counter-steered bends.
export type RacePoint=Readonly<{x:number;z:number}>
export const courseScale=1.5
// North is -Z. Rotate the model a quarter turn anticlockwise on the chart.
export const courseTurn=Math.PI/2
export const centre={x:-218,z:-74}
export const courseXZ=(x:number,z:number):[number,number]=>[
  centre.x+(z+61)*courseScale,centre.z-(x+131)*courseScale,
]
export const modelPoint=({x,z}:RacePoint)=>({
  x:(centre.z-z)/courseScale-131,z:(x-centre.x)/courseScale-61,
})
function point(u:number,v:number):RacePoint{
  const [x,z]=courseXZ(u,v)
  return {x,z}
}
export const raceMark=point(-161,-74)
export const raceGrid=point(-161,-81)
export const raceEntry=point(-114,-26)
export const railOffset=6.6*courseScale
export const gates=[
  {...raceMark,dir:1,title:'START / FINISH'},
  {...point(-101,-52),dir:-1,title:'CHECKPOINT 1'},
  {...point(-132,-79),dir:-1,title:'CHECKPOINT 2'},
] as const
const line=[raceMark]
function bend(x:number,z:number,r:number,from:number,turn:number){
  for(let i=1;i<=9;i++){
    const a=(from+turn*i/9)*Math.PI/2
    line.push(point(x+r*Math.cos(a),z+r*Math.sin(a)))
  }
}
line.push(point(-161,-64))
bend(-148,-64,13,2,-1)
line.push(point(-137,-51))
bend(-137,-41,10,-1,1)
line.push(point(-127,-38))
bend(-115,-38,12,2,-1)
line.push(raceEntry,point(-113,-26))
bend(-113,-38,12,1,-1)
line.push(gates[1],point(-101,-53))
bend(-113,-53,12,0,-1)
line.push(point(-121,-65))
bend(-121,-76,11,1,1)
line.push(gates[2],point(-132,-84))
bend(-144,-84,12,0,-1)
line.push(point(-148,-96))
bend(-148,-83,13,-1,-1)
line.push(raceGrid,raceMark)
export const raceCircuit:readonly RacePoint[]=line
const distance=[0]
for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i]
  distance.push(distance[i-1]+Math.hypot(b.x-a.x,b.z-a.z))
}
export const lapLength=distance[distance.length-1]
export function atDistance(metres:number){
  const d=((metres%lapLength)+lapLength)%lapLength
  let i=1,end=line.length-1
  while(i<end){
    const mid=(i+end)>>>1
    if(distance[mid]<d)i=mid+1
    else end=mid
  }
  const a=line[i-1],b=line[i],t=(d-distance[i-1])/(distance[i]-distance[i-1])
  const prev=line[(i+line.length-3)%(line.length-1)],next=line[(i+1)%(line.length-1)]
  const heading=Math.atan2(b.x-a.x,b.z-a.z)
  const smooth=(angle:number)=>Math.atan2(Math.sin(angle-heading),Math.cos(angle-heading))
  const yaw=heading+.5*((1-t)*smooth(Math.atan2(a.x-prev.x,a.z-prev.z))+t*smooth(Math.atan2(next.x-b.x,next.z-b.z)))
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw}
}

export function nearestLane(x:number,z:number){
  let gap=Infinity,metres=0
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],u=b.x-a.x,v=b.z-a.z
    const t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v)))
    const d=(x-a.x-t*u)**2+(z-a.z-t*v)**2
    if(d<gap){
      gap=d
      metres=distance[i-1]+t*(distance[i]-distance[i-1])
    }
  }
  return {gap:Math.sqrt(gap),metres}
}
