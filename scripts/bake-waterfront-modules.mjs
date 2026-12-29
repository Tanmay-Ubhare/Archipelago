import { writeFile } from 'node:fs/promises'
import { BoxGeometry, ExtrudeGeometry, Path, Shape, ShapeGeometry } from 'three'

// Authored in metres with Y up, facing +X, with the mounting plane at X=0.
const parts = new Map()
const round = value => Math.round(value * 10000) / 10000
function push(material, vertices) {
  if (!parts.has(material)) parts.set(material, [])
  const points = parts.get(material)
  for (const vertex of vertices) {
    points.push(...vertex.map(round))
  }
}
function polygon(points, target = new Shape()) {
  points.forEach(([x,y],i)=>i===0?target.moveTo(x,y):target.lineTo(x,y))
  target.closePath()
  return target
}
function arch(z, radius, spring, bottom=0) {
  const points = [[z-radius,bottom],[z+radius,bottom]]
  for(let i=0;i<=12;i++) {
    const angle=i*Math.PI/12
    points.push([z+radius*Math.cos(angle),spring+radius*Math.sin(angle)])
  }
  return points
}
function solid(material, outline, at, depth, holes=[]) {
  const shape=polygon(outline)
  shape.holes=holes.map(points=>polygon(points,new Path()))
  const geo=depth
    ?new ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1})
    :new ShapeGeometry(shape)
  const pos=geo.getAttribute('position')
  const index=geo.index
  const vertex=i=>[at+pos.getZ(i),pos.getY(i),pos.getX(i)]
  for(let i=0;i<(index?.count??pos.count);i+=3) {
    const j=n=>index?index.getX(i+n):i+n
    push(material,[vertex(j(0)),vertex(j(2)),vertex(j(1))])
  }
}
function box(material, x,y,z, depth,height,width) {
  const geo=new BoxGeometry(depth,height,width).translate(x,y,z)
  const pos=geo.getAttribute('position'), index=geo.index
  for(let i=0;i<index.count;i++) {
    const vertex=index.getX(i)
    push(material,[[pos.getX(vertex),pos.getY(vertex),pos.getZ(vertex)]])
  }
}
function finish() {
  const result=Array.from(parts,([material,triangles])=>{
    const vertices=new Map(), points=[], indices=[]
    for(let i=0;i<triangles.length;i+=9){
      const [ax,ay,az,bx,by,bz,cx,cy,cz]=triangles.slice(i,i+9)
      const u=[bx-ax,by-ay,bz-az],v=[cx-ax,cy-ay,cz-az]
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
      const length=Math.hypot(...n)
      if(length===0)continue
      const normal=n.map(value=>round(value/length)).join(',')
      for(let j=i;j<i+9;j+=3){
        const vertex=triangles.slice(j,j+3)
        const key=vertex.join(',')+'|'+normal
        if(!vertices.has(key)){
          vertices.set(key,points.length/3)
          points.push(...vertex)
        }
        indices.push(vertices.get(key))
      }
    }
    return {material,points,indices}
  })
  parts.clear()
  return result
}

const doorZ=.82, doorRadius=.64, spring=1.46
const windowZ=-1.73
const opening=arch(doorZ,doorRadius,spring,-.06)
const windowOpening=[[windowZ-.55,.92],[windowZ+.55,.92],[windowZ+.55,2.08],[windowZ-.55,2.08]]
// Trace through the door opening at the base so no plaster crosses its threshold.
solid('plaster',[[-3.48,0],[doorZ-doorRadius,0],...opening.slice(2).reverse(),
  [doorZ+doorRadius,0],[3.48,0],[3.48,2.96],[-3.48,2.96]],-.25,.25,[windowOpening])
for (const side of [-1,1]) {
  for(let i=0;i<4;i++) {
    const y=(i+.5)*spring/4
    box(i%2?'stone':'warmStone',.018,y,doorZ+side*(doorRadius+.102),.16,spring/4-.012,.2)
  }
}
for(let i=0;i<11;i++) {
  const r=doorRadius+.212
  const a=(i+.065)*Math.PI/11,b=(i+.935)*Math.PI/11
  const at=(radius,t)=>[doorZ+Math.cos(t)*radius,spring+Math.sin(t)*radius]
  solid(i%3===0?'warmStone':'stone',[at(doorRadius,a),at(r,a),at(r,b),at(doorRadius,b)],-.035,.137)
}
solid('teal',arch(doorZ,doorRadius-.044,spring,.035),-.105,.047)
for(let i=-2;i<=2;i++) {
  const u=i*.194
  const top=spring+Math.sqrt((doorRadius-.065)**2-u*u)
  box('tealShade',-.056,(top+.045)/2,doorZ+u,.007,top-.045,.012)
}
box('brass',-.014,1.03,doorZ+.18,.092,.083,.046)
box('stone',-.012,.034,doorZ,.34,.068,1.61)
const plasterBay=finish()

// One open shutter pair, with real recess, sill and angled louvers.
box('glazing',-.125,.59,0,.046,1.15,1.10)
for (const side of [-1,1]) {
  box('wood',.02,.59,side*.513,.15,1.22,.117)
  const centre=side*.76
  for (const edge of [-1,1]) box('teal',.065,.59,centre+edge*.181,.112,1.06,.075)
  for (const y of [.085,1.095]) box('teal',.065,y,centre,.112,.105,.41)
  for (let i=0;i<8;i++) {
    const y=.185+i*.113
    solid('tealShade',[[centre-.151,y],[centre+.151,y],[centre+.151,y+.072],[centre-.151,y+.072]],.079,.033)
    box('teal',.117,y+.059,centre,.043,.027,.304)
  }
}
for (const y of [.057,1.161]) box('wood',.02,y,0,.15,.113,1.16)
box('wood',.018,.60,0,.15,1.12,.078)
box('wood',.02,.63,0,.15,.072,1.08)
box('stone',.062,.01,0,.29,.10,1.30)
const shutterBay=finish()

// Hollow lower lip. Omit the covered uphill end and the hidden underside.
const barrel=[]
for(let i=0;i<=8;i++) {
  const angle=i*Math.PI/8
  barrel.push([Math.cos(angle)*.5,Math.sin(angle)*.82])
}
for(let i=0;i<8;i++) {
  const [a,b]=barrel.slice(i,i+2)
  const point=([x,y],z)=>[x,y,z]
  const outerA=point(a,.5),outerB=point(b,.5),upperA=point(a,-.5),upperB=point(b,-.5)
  push('clay',[upperB,outerA,upperA,upperB,outerB,outerA])
  const inner=([x,y],z)=>[x*.82,y*.8-.019,z]
  const innerA=inner(a,.5),innerB=inner(b,.5)
  push('clay',[outerB,innerA,outerA,outerB,innerB,innerA])
  const backA=inner(a,.28),backB=inner(b,.28)
  push('clay',[innerB,backA,innerA,innerB,backB,backA])
}
const barrelTile=finish()

const output=new URL('../src/assets/home/waterfront.json',import.meta.url)
await writeFile(output,JSON.stringify({plasterBay,shutterBay,barrelTile})+'\n')
