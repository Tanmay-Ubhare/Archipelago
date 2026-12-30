import { Group, Mesh, MeshStandardMaterial } from 'three'
import type { Boundaries } from './collisions'
import { Geometry, type Point } from './geometry'
import { mooredVessels } from './mooredVessels'
import { landmarks } from './geography'

const beam=0x76432b, plank=0xc58a4e, ivory=0xffedc3, glass=0x234951, tile=0xca5537
const slate=0x4e626c, stone=0xb5bdb2, brass=0xf8b637, ink=0x202c39
const tau=Math.PI*2

// Local metres, with the positive Z face looking out across the landing.
function taper(g:Geometry,x:number,y:number,z:number,r:number,top:number,h:number,color:number,n=12){
  const p=(i:number,s:number,v:number):Point=>[x+s*Math.cos(i*tau/n),v,z+s*Math.sin(i*tau/n)]
  for(let i=0;i<n;i++){
    g.face(color,p(i,r,y),p(i,top,y+h),p(i+1,top,y+h),p(i+1,r,y))
    if(top)g.face(color,[x,y+h,z],p(i+1,top,y+h),p(i,top,y+h))
  }
}

function hut(g:Geometry,x:number,y:number,z:number,roof:number,awning=0){
  g.box([x,y+1.32,z],[4,2.64,3.6],roof===tile?ivory:0xcd925a)
  for(const s of [-1,1]){
    g.face(0xe6b577,[x-2,y+2.62,z+s*1.8],[x+2,y+2.62,z+s*1.8],[x,y+4,z+s*1.8])
    for(let i=0;i<13;i++)g.box([x+s*1.13,y+3.27,z+(i-6)*.35],[2.78,.18,.344],roof+(i%3)*0x040301,[0,0,-s*.57])
    for(const t of [-1,1])g.box([x+1.96*s,y+1.34,z+1.8*t],[.16,2.68,.17],beam)
    g.box([x+s*2,y+1.5,z],[.09,1.1,1.25],glass)
    for(const t of [-1,1])g.box([x+s*2.09,y+1.5,z+t*.81],[.1,1.18,.4],0x237d79)
  }
  g.post([x,y+4.06,z-2.35],[x,y+4.06,z+2.35],.14,roof)
  g.box([x-.87,y+1.08,z+1.82],[1.13,2.16,.09],beam)
  g.box([x+.9,y+1.51,z+1.82],[1.27,1.1,.12],glass)
  g.box([x+.9,y+1.51,z+1.9],[.08,1.1,.1],ivory)
  g.box([x+.9,y+.91,z+1.95],[1.53,.13,.32],beam)
  if(!awning)return
  for(let i=-5;i<=5;i++){
    const color=i%2?ivory:awning
    g.box([x+i*.4,y+2.22,z+2.77],[.4,.09,2.1],color,[.31,0,0])
    g.box([x+i*.4,y+1.79,z+3.75],[.4,.3,.08],color)
  }
  for(const s of [-1,1])g.post([x+s*2,y,z+3.66],[x+s*2,y+2,z+3.66],.075,beam)
}

function deck(g:Geometry,x:number,y:number,z:number,w:number,d:number){
  const count=Math.ceil(d/.36)
  for(let i=0;i<count;i++)g.box([x,y-.11,z-d/2+(i+.5)*d/count],[w,.22,d/count-.012],i%3?plank:0xba7847)
  for(const s of [-1,1]){
    const u=x+s*(w/2-.14)
    g.box([u,y-.3,z],[.22,.25,d],beam)
    for(let i=0;i<=Math.ceil(d/2.8);i++){
      const v=z+(d-.3)*(i/Math.ceil(d/2.8)-.5)
      g.post([u,-1,v],[u,y+.35,v],.14,beam)
      g.post([u,y+.24,v],[u,y+.32,v],.15,ivory)
    }
  }
}

function farms(g:Geometry,group:Group,animate:((t:number)=>void)[]){
  hut(g,10,3.85,-1.5,tile)
  g.box([10,1.9,-1.5],[4.26,3.9,4],0xa98760)
  for(const [x,z,y] of [[-6,-3,4],[5,1,3.94]]){
    taper(g,x,.1,z,2.44,2.44,y,0xa68a62)
    taper(g,x,y,z,1.95,1.23,5.5,ivory)
    taper(g,x,y+5.45,z,1.88,.12,2.14,tile)
    g.box([x,y+1,z+1.83],[1.04,2,.14],beam)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      g.box([x+1.43*Math.sin(a),y+4,z+1.43*Math.cos(a)],[.48,.87,.12],glass,[0,a,0])
    }
    const blades=new Geometry()
    for(let i=0;i<4;i++){
      const a=i*tau/4
      const bar=(u:number,v:number,w:number,h:number,c:number,depth=0)=>
        blades.box([u*Math.cos(a)-v*Math.sin(a),v*Math.cos(a)+u*Math.sin(a),depth],[w,h,.11],c,[0,0,a])
      bar(0,2.11,.19,4.35,beam)
      bar(.5,2.74,.94,3,ivory,-.11)
      for(let j=0;j<=6;j++)bar(.52,1.25+j*.5,1.17,.065,plank)
      bar(1,2.75,.08,3.17,beam)
    }
    blades.post([0,0,-.9],[0,0,.38],.33,beam)
    const wheel=blades.build('Linen sails',true)
    wheel.position.set(x,y+4.92,z+2.16)
    group.add(wheel)
    animate.push(t=>{wheel.rotation.z=x*.21-t*.37})
  }
  for(const [x,z,y] of [[-4,1,3.88],[2,-2,3.87],[10,2.6,3.65],[-1.1,4.7,3.72],[4.1,4.7,3.74],[9.3,6.4,3.54],[14.5,5.6,3.43],[15.2,1.6,3.54],[16,-2.4,3.56]]){
    g.box([x,y/2,z],[5,y,3.6],0xa1724e)
    for(let j=0;j<3;j++)for(let k=0;k<5;k++)
      g.beveledBox([x+k-2,y-.27-j*.52,z+1.82],[.985,.5,.24],(k+j)%3?0xc59e78:0xd7af7e)
    for(let i=-4;i<=4;i++)g.beveledBox([x+.52*i,y+.18,z],[.39,.51,3.42],x===2||x===4.1||x===15.2?0x83b33a:i%2?0xf5bc3d:0xffd853)
    for(const s of [-1,1]){
      g.box([x,y+.45,z+1.8*s],[5,.13,.14],plank)
      for(let j=-1;j<=1;j++)g.box([x+j*2.38,y+.37,z+1.8*s],[.14,.85,.14],beam)
    }
  }
}

function quarry(g:Geometry,light:Geometry){
  // The benches are open to the sky, stepping down from the ridge to the pit.
  const rim=(i:number,r:number,h:number):Point=>{
    const a=i*tau/24
    const d=r*(1+.046*Math.cos(a*5)+.04*Math.sin(a*3))
    return [d*Math.cos(a),h,.76*d*Math.sin(a)]
  }
  taper(g,0,.1,0,6,6,.51,0x675044,16)
  for(let level=0;level<4;level++){
    const r=4+level*3,h=.6+level*1.55
    for(let j=0;j<24;j++){
      g.face(level%2?0x99644c:0x885e4a,rim(j,r,h),rim(j+1,r,h),rim(j+1,r+.52,h+1.55),rim(j,r+.52,h+1.55))
      g.face(level%2?0xdda369:0xeeb67a,rim(j,r+.52,h+1.55),rim(j+1,r+.52,h+1.55),rim(j+1,r+3,h+1.55),rim(j,r+3,h+1.55))
      if(level===3){
        g.face(0x8d6049,rim(j,r+3,h+1.55),rim(j+1,r+3,h+1.55),rim(j+1,r+3,1),rim(j,r+3,1))
        for(const d of [14.2,15.1])g.post(rim(j,d,6.86),rim(j+1,d,6.86),.074,slate)
        g.post(rim(j,13.96,6.82),rim(j,15.34,6.82),.12,beam)
      }
    }
  }
  // Break up the exposed cut with scree, leaving the three bridgeheads clear.
  for(let i=0;i<52;i++){
    const a=i*24/52
    if([0,3,8,24].some(j=>Math.abs(a-j)<1.1))continue
    const point=rim(a,16.17,2.4)
    g.rock(point,[1.55,2.28+.94*Math.sin(i*4),1.53],i%2?0x95654d:0x735345,[.18,a,.22])
  }
  for(const [x,y,z,c] of [[0,.5,0,0x16dae5],[-5,2,-1,0xf051ce],[-8,3.5,2,0x9069ff],[8,3.5,-1,0x4cf9ec],[1,5,-8,0xffad24],[-10,5,-4,0xb05cff]]){
    for(let i=-1;i<=1;i++){
      const u=x+i*.73,h=i?1.88:3.48
      taper(light,u,y-.3,z,.49,.62,h,c,5)
      taper(light,u,y-.3+h,z,.62,0,1.04,c,5)
    }
  }
  for(const j of [1,2,11,12]){
    const [x,y,z]=rim(j,14.65,7.49)
    g.beveledBox([x,y,z],[1.3,1,2.25],slate,[0,-j*tau/24,0])
    g.rock([x,y+.52,z],[.61,.38,.77],ink)
  }
  deck(g,4,5.45,4,5,2.4)
  g.post([5,5,4],[5,10,4],.25,beam)
  g.post([5,9.8,4],[5,10.2,8],.2,plank)
  g.post([5,7,4],[5,10,6.9],.16,beam)
  g.post([5,10,8],[5,6.6,8],.045,ink)
  g.box([5,6,8],[1.35,1.2,1.36],plank)
  for(const y of [5.59,6.42])g.box([5,y,8],[1.39,.13,1.4],slate)
}

function volcano(g:Geometry,light:Geometry,group:Group,animate:((t:number)=>void)[]){
  const levels=[[-.65,11],[5,8.7],[9,5],[14,2.5]]
  const rim=(j:number,i:number):Point=>{
    const [y,r]=levels[j],a=i*tau/18+.08*Math.sin(j*4)
    const d=r*(1+.12*Math.sin(a*5+j))
    return [Math.cos(a)*d,y+.5*Math.cos(7*a),Math.sin(a)*d*.78]
  }
  for(let i=0;i<18;i++){
    for(let j=0;j<3;j++){
      const a=rim(j,i),b=rim(j,i+1),c=rim(j+1,i+1),d=rim(j+1,i)
      g.face([0x584141,0x403844,0x774944][(i+j)%3],a,b,d)
      g.face(i%2?0x473841:0x503d39,b,c,d)
      if([2,5,9,13,17].includes(i)){
        light.post(a,d,.36,0xff4909)
        const outside=([x,y,z]:Point):Point=>[x*1.03,y+.18,z*1.03]
        light.post(outside(a),outside(d),.21,0xffcc36)
      }
    }
    light.face(0xff6814,rim(3,i),rim(3,i+1),[0,13.6,0])
  }
  for(let i=0;i<31;i++){
    const a=i*tau/31,r=8.96+.57*Math.sin(i*42)
    if([2,5,9,13,17].some(j=>Math.abs(a-j*tau/18)<.14))continue
    g.rock([r*Math.cos(a),1.52,r*.77*Math.sin(a)],[2,2.6+Math.cos(i*5),1.8],
      i%2?0x604846:0x493840,[.12,a,.3])
  }
  deck(g,-10,1.21,10.5,2.46,6.3)
  for(let j=0;j<5;j++)g.box([-10,2.34-j*.26,8.37+j*.41],[2.44,.29,.45],stone)
  deck(g,-12,2.45,7.25,7,2.4)
  for(let i=0;i<11;i++){
    g.box([-12,2.33+i*.265,6.5-i*.36],[2.44,.32,.42],slate)
    for(const side of [-1,1])g.box([-12+side*1.14,2.53+i*.265,6.5-i*.36],[.13,.15,.42],brass)
  }
  for(let i=0;i<15;i++){
    const a=i*2.4
    g.rock([-12+4.4*Math.sin(a),2.4,1+3.15*Math.cos(a)],[1.9,2.47,1.53],i%2?0x6c5852:0x473f45)
  }
  for(const x of [-14,-10]){
    g.post([x,2.35,7],[x,6,7],.14,slate)
    g.box([x,6,7],[1,.58,.51],brass)
    g.box([x,6,7.27],[.86,.41,.05],ivory)
  }
  for(let i=0;i<8;i++){
    const cloud=new Geometry()
    cloud.rock([0,0,0],[1.32,1.16,1.25],i%2?0xbcb0a2:0x948b8b)
    const puff=cloud.build('Steam',false)
    group.add(puff)
    animate.push(t=>{
      const f=(i/8+t*.15)%1
      puff.position.set(6*f*f,14+9*f,Math.sin(f*7+i)*.54)
      puff.scale.setScalar(Math.sin(f*Math.PI)*1.25)
    })
  }
  for(const x of [-10,-14]){
    taper(g,x,0,1,2.24,2.24,6,slate)
    taper(g,x,6,1,2.16,1.33,1.37,stone)
    g.post([x,4,1],[x,4.66,1],2.3,brass)
    g.post([x,5.2,1],[x,5.7,1],2.26,glass)
    g.post([x,7.36,1],[x,8,1],.56,slate)
    g.post([x,4.28,2],[x,4.28,6],.26,stone)
    g.post([x,4.28,6],[x,2.32,6],.26,stone)
  }
  g.post([-14,6,1],[-10,6,1],.26,stone)
  g.post([-14,7,1],[-14,11.5,1],.1,ivory)
  for(let i=0;i<4;i++)g.post([-14,8+i*.88,1],[-14,8.37+i*.88,1],.13,tile)
  g.rock([-14,11.54,1],[.22,.22,.22],brass)
}

function submarine(g:Geometry){
  for(const x of [-8,8]){
    for(const side of [-1,1]){
      g.post([x+side*1.52,4,-4],[x+side*.64,14,-4],.17,slate)
      for(let i=0;i<4;i++)g.post([x+side*(1.52-i*.22),4+i*2.5,-4],[x-side*(1.3-i*.22),6.5+i*2.5,-4],.095,stone)
    }
    taper(g,x,13.9,-4,1.2,1.2,.55,slate)
    taper(g,x,14.45,-4,.45,2,1,ivory)
    g.post([x,14.7,-4],[x,16.7,-4],.095,ink)
    g.rock([x,16.7,-4],[.24,.24,.24],tile)
  }
  for(const x of [-5.2,5.2])for(let i=0;i<5;i++){
    const z=7+i*2.27
    g.post([x,.85,z],[x,1.52,z],.22,slate)
    g.post([x,1.36,z],[x,1.54,z],.23,brass)
  }
  for(let i=0;i<12;i++)g.box([-10.3+i*.42,7,5.11],[.07,1.24,.15],slate)
  for(let i=0;i<9;i++)g.box([-3.6+i*.9,6.31,5.52],[.89,.37,.12],i%2?ink:brass)
  for(let i=-3;i<=3;i++)g.rock([i*2.7,5,-2],[4.4,6.5-Math.abs(i),5],i%2?slate:0x68747a)
  g.box([0,3.5,3],[9,7,1],ink)
  for(let i=0;i<3;i++){
    const x=5.6-i*.47
    for(const s of [-1,1])g.beveledBox([x*s,3.7,2+i*1.42],[1.26,7.4,2],i===1?slate:stone)
    g.beveledBox([0,7.48-i*.34,2+i*1.42],[2*x+1.24,1.15,2],i===1?slate:stone)
  }
  for(const s of [-1,1]){
    g.box([s*5.2,.15,10],[2.4,1.8,14],stone)
    for(let i=0;i<7;i++)g.box([s*4.05,1.04,4.5+i*1.86],[.32,.16,1.8],i%2?ink:brass)
  }
  g.post([0,.42,4],[0,.42,16],1.49,ink)
  g.rock([0,.36,16],[1.6,1.48,2.1],ink)
  g.beveledBox([0,2.35,9],[1.43,2.34,3.28],slate)
  g.box([0,3.12,9],[1.47,.42,3.32],glass)
  g.post([0,3,9],[0,4.6,9],.12,ink)
  g.post([0,4.6,9],[0,4.6,9.56],.12,ink)
  g.box([0,.96,13],[5.7,.22,1.13],slate)
  g.box([-8,4,3],[5,8,4],stone)
  g.box([-8,7,3],[5.17,1.03,4.18],glass)
  g.post([-8,8,3],[-8,10,3],.17,slate)
  g.post([-8,10,3],[-8,10.45,3.54],1.68,ivory)
  g.post([-8,10,3],[-8,11.4,4.68],.1,slate)
}

function lagoon(g:Geometry,group:Group,animate:((t:number)=>void)[]){
  deck(g,0,1,-2.4,17,1.56)
  deck(g,0,1,-6,1.8,5.6)
  deck(g,0,1,3.9,1.72,11)
  deck(g,0,1.02,9,10,1.52)
  for(const x of [-5,5]){
    deck(g,x,1.06,11.9,4.9,4.8)
    hut(g,x,1.06,11.9,0xe1b358)
  }
  for(const s of [-1,1]){
    deck(g,7*s,1,.3,1.68,4)
    for(const z of [-5,4.8]){
      deck(g,7*s,1.04,z,5,5)
      hut(g,7*s,1.04,z,0xdb9d43)
    }
  }
  for(let i=0;i<3;i++){
    const turtle=new Geometry()
    turtle.rock([0,0,0],[.69,.34,.92],0x60953c)
    turtle.rock([0,0,.91],[.27,.22,.36],0x97c851)
    for(const s of [-1,1]){
      turtle.rock([s*.64,0,.28],[.49,.08,.23],0x84be56,[0,-s*.56,0])
      turtle.rock([s*.41,0,-.62],[.19,.08,.32],0x84be56)
      turtle.rock([s*.17,.12,1.09],[.05,.05,.05],ink)
    }
    const animal=turtle.build('Lagoon turtle',false)
    animal.traverse(m=>{m.userData.moving=true})
    group.add(animal)
    animate.push(t=>{
      const a=t*.28+i*tau/3
      animal.position.set((i===1?-1:1)*2.92+1.19*Math.cos(a),-.08+.09*Math.sin(3*a),3.8+2.7*Math.sin(a))
      animal.rotation.y=-a
    })
  }
}

function temple(g:Geometry){
  const sand=0xdcbc87
  for(const [x,z] of [[-7,5],[-6,-4],[6,3],[3,6],[-4,6],[7,-4],[-9,1]]){
    for(let i=-2;i<=2;i++){
      const u=x+i*.38, h=.39+.4*Math.cos(i*1.52)
      const c=i%2?0xef685d:0xffa56a
      g.post([x,-.78,z],[u,h,z+i*.15],.11,c)
      g.post([u,h,z+i*.15],[u+.22,h+.22,z+i*.15],.084,c)
    }
  }
  for(let i=0;i<8;i++){
    const w=11-i*1.16
    g.beveledBox([0,i*.67-.39,0],[w,.74,w],i%3?sand:0x98a67a)
    g.box([0,i*.67-.08,0],[w+.19,.14,w+.19],ivory)
  }
  g.box([0,5.4,0],[2.94,1.64,2.94],sand)
  g.box([0,5.29,1.48],[1.19,1.57,.09],ink)
  g.box([0,6.31,0],[3.48,.38,3.48],ivory)
  for(const s of [-1,1]){
    g.box([s*1.2,2.38,3.84],[.44,.43,7.23],sand,[.785,0,0])
    for(let j=0;j<6;j++)g.box([s*1.46,5.52,j*.44-1.1],[.27,1.52,.18],ivory)
  }
  for(let i=0;i<16;i++)g.box([0,i*.29,6-i*.295],[1.9,.37,.52],ivory)
  for(const [x,z,h] of [[-8,-3,4],[-8,2,4],[-8,7,1.4],[8,-2,3],[8,3,3],[7,7,1.8]]){
    g.box([x,h/2-.6,z],[1.19,h+1.2,1.19],sand)
    g.box([x,h,z],[1.65,.43,1.65],ivory)
    for(let i=0;i<4;i++)g.box([x-.45+i*.3,h*.5,z+.6],[.09,h*.85,.07],0x9b9474)
    if(z<0)g.box([x,h+.54,z+2.5],[1.49,.75,6.58],sand)
  }
}

// Angle the carved crown toward the southern approach. The landing stays
// aligned with the narrow eastern inlet.
function hideout(landing:Geometry,site:Group){
  const g=new Geometry()
  const bone=0xd5c5a3
  for(const s of [-1,1]){
    g.rock([-2,5,s*4.9],[4,5,3.6],0x736459)
    g.rock([1,10,s*2.16],[3.4,3.45,3.1],bone)
    g.rock([4.39,10.31,s*2.12],[.85,1.45,1.51],ink)
    for(let i=0;i<3;i++)g.beveledBox([3.32,7.33,s*(.52+i*1.03)],[1.07,2-.23*i,.89],bone)
  }
  g.rock([0,12,0],[4.36,2.95,5.1],bone)
  g.rock([4,8.93,0],[.42,.83,.58],ink)
  g.rock([2.3,4.2,0],[1.44,3.9,3.2],0x30252a)
  const crown=g.build('Skull cliff',true)
  crown.rotation.y=-.83
  crown.position.set(-1,0,-1)
  site.add(crown)
  caveLanding(landing)
}

function caveLanding(g:Geometry){
  for(const [x,z] of [[-13,3],[-7,6]]){
    deck(g,x,3.46,z,5.7,5.9)
    hut(g,x,3.46,z,0xc98333)
  }
  deck(g,-1,3.44,6,7.1,1.8)
  deck(g,4,1.52,0,2.9,6)
  g.box([4.51,2.02,0],[1,.94,1.52],beam)
  for(const z of [-.51,.51])g.box([4.51,2.02,z],[1.04,.98,.14],brass)
  g.box([5.04,2.13,0],[.1,.32,.25],brass)
  for(let i=-12;i<=12;i++){
    const z=i*.59,y=4.05+i*i*.015
    g.box([5,y,z],[1.6,.13,.54],plank,[i*-.05,0,0])
    for(const x of [4.25,5.75]){
      if(i%3===0)g.post([x,y,z],[x,y+1.1,z],.064,beam)
      g.post([x,y+1,z],[x,y+1+(2*i+1)*.015,z+.59],.05,beam)
    }
  }
  for(const s of [-1,1]){
    deck(g,5,6.3,s*8,3.7,2.4)
    taper(g,5,9,s*8,2.6,0,1.59,plank,4)
    for(const dx of [-1.4,1.4])for(const dz of [-.95,.95])
      g.post([5+dx,5,s*8+dz],[5+dx,9.26,s*8+dz],.12,beam)
  }
}

function falls(g:Geometry,group:Group,animate:((t:number)=>void)[]){
  for(let i=0;i<25;i++){
    const a=i*2.4
    const x=Math.cos(a)*(2.85+i%3*.46),z=-.65+Math.sin(a)*3
    if(z>0&&Math.abs(x)<2.4)continue
    g.rock([x,4.65,z],[1.33,1.37+.43*Math.cos(i),1.22],i%2?0x9ca693:0x747f70)
  }
  for(let i=-5;i<=5;i++){
    const x=i*.47,z=1.56+.31*Math.cos(i*3)
    g.box([x,2.72,z],[.55,5.66,.62],i%2?0x8ceeed:0x5cd6df,[-.22,0,0])
    g.box([x,5.43,-1.42],[.54,.18,5.67],0x48cde1)
    g.rock([x,.16,z+.81],[.89,.45,.84],0xd6fffb)
    const streak=new Geometry()
    streak.post([0,0,0],[0,.91,-.21],.079,0xe4fffb)
    const stream=streak.build('Cascade',false)
    group.add(stream)
    animate.push(t=>{
      const v=(t*1.18+i*3.45+20)%1
      stream.position.set(x,4.62-4.4*v,z-.09+.98*v)
    })
  }
  for(const s of [-1,1])for(let i=0;i<5;i++)
    g.rock([s*(3.68+.83*Math.sin(i)),1.44+i*.34,2-i],[1.91,2.72,1.65],i%2?0x8d9281:0x798a83)
}

function sanctuary(g:Geometry){
  for(const [x,z] of [[-8,1],[-6,4],[1,-2],[6,1],[8,5],[-4,-1],[-11,-3],[10,-3],[12,3],[-5,-6],[5,-6]]){
    g.post([x,1,z],[x+.4,5,z],.36,beam)
    for(let i=0;i<7;i++){
      const a=i*tau/7,u=Math.sin(a),v=Math.cos(a)
      const knee:Point=[x+u*1.23,1,z+v*1.23]
      g.post([x+.18,2.7,z],knee,.16,beam)
      g.post(knee,[x+u*1.81,-.47,z+v*1.81],.12,beam)
      g.rock([x+u*1.45,4.7+.74*Math.cos(i*3),z+v*1.44],[1.93,1.73,1.79],
        [0x338553,0x5aa542,0x87b937][i%3])
    }
  }
  deck(g,-1,1.7,2,5,5)
  deck(g,-1,1.69,5.8,1.76,2.6)
  deck(g,-1,1.68,7.84,11,1.56)
  hut(g,-1,1.7,2,0x407772)
  for(let i=0;i<5;i++)g.box([-2.62+i*.34,5.19,2],[.38,.12,2.8],0x305673,[0,0,.57])
}

function market(g:Geometry){
  for(const [x,z,y,color] of [[-6,-6,2.87,0x168ba0],[.7,-5,3.3,0xd44135],[7,-3,3.48,0xf7ae26]]){
    deck(g,x,y,z+1.4,6,7.4)
    hut(g,x,y,z,tile,color)
    g.box([x,y+.42,z+3],[3.3,.84,.87],beam)
    for(let i=-3;i<=3;i++)for(const v of [2.83,3.2])
      g.rock([x+i*.43,y+.93,z+v],[.22,.19,.21],i<0?brass:tile)
    for(let i=0;i<6;i++)g.box([x+i*.08,y-.18-i*.32,z+5.3+i*.38],[2.48,.37,.46],plank)
  }
  for(let i=0;i<21;i++)g.box([-13.8+i*.42,1.11,1.5],[.402,.07,3.91],plank)
  deck(g,11,2.2,5,6,8)
  hut(g,11,2.2,4,0xc38a43,0x168ba0)
  deck(g,6,2.2,5,4.2,2)
  deck(g,2,1.25,8,4.2,8)
  deck(g,6,1.25,11,3.8,2)
  for(let i=0;i<5;i++)g.post([.64+i*.68,1.24,10],[.64+i*.68,2,10],.32,beam)
}

function grandstand(g:Geometry){
  g.box([-.6,.14,1.6],[7.12,.81,17.63],slate)
  for(let i=-4;i<=4;i++){
    g.box([-.6,.6,1.6-i*1.94],[7.16,.29,1.94],i%2?ivory:tile)
  }
  for(let i=0;i<4;i++)g.box([0,1.53+i*1.48,9.84],[3.54,.27,.15],tile)
  for(const s of [-1,1]){
    g.post([0,8.4,8+s*1.6],[0,11,8+s*1.6],.085,slate)
    g.face(s>0?tile:brass,[0,11,8+s*1.6],[0,9.94,8+s*1.6],[2.25,10.45,8+s*1.6])
  }
  for(let j=0;j<5;j++){
    g.box([-3+j*1.17,.32+j*.48,0],[1.25,2+j*.96,13],stone)
    for(let i=-6;i<=6;i++)g.box([-3+j*1.17,1.45+j*.48,i],[.86,.24,.88],i%3?tile:ivory)
  }
  for(const z of [-6,0,6])g.post([1.64,2,z],[1.64,6.4,z],.16,slate)
  g.box([-.65,6.54,0],[6.95,.28,14],ivory,[0,0,-.13])
  g.box([-4.1,6.94,0],[.18,.48,14],tile)
  g.box([0,3.72,8],[3.4,8.58,3.6],ivory)
  g.box([0,7.64,8],[4.02,1.55,4],glass)
  g.box([0,8.51,8],[4.4,.34,4.35],tile)
}

function waterfront(g:Geometry){
  // Continue the old village around the back of the inlet, leaving the
  // opening camera and the route to the exhibition quay clear.
  for(const [x,z,h] of [[-22,14,2.35],[-17,14.8,3.3],[-12,14,2.35],[-7,13.4,2.62],[8,14,2.4],
    [-28,18,2.25],[-21,19.6,2.44],[-16,20,2.36],[13,18.6,2.24],[18,19.2,3.3],[23,18.8,2.45]]){
    const facade=[0xffdd9c,0xffefd1,0xe79569,0xe7c08c][Math.abs(x)%4]
    g.box([x,h/2,z],[4.4,h,4],0xc2a17e)
    g.box([x,h+1.34,z],[4.18,2.68,3.76],facade)
    for(const side of [-1,1]){
      g.box([x,h+2.55,z+side*1.9],[4.45,.24,.33],beam)
      for(const dx of [-1.23,0,1.23])
        g.box([x+dx,h+1.05,z+side*1.9],[.86,2.12,.14],dx?glass:beam)
    }
    const extra=x%3===0?2.52:0
    if(extra){
      g.box([x,h+3.94,z],[4.18,extra,3.76],facade)
      for(const u of [-1.24,0,1.24]){
        g.box([x+u,h+4,z+1.9],[.79,1.39,.14],glass)
        g.box([x+u,h+3.28,z+2],[1,.14,.39],ivory)
      }
    }
    hut(g,x,h+2.68+extra,z,tile)
    for(const s of [-1,1]){
      g.box([x+s*1.25,h+4.1+extra,z-1.82],[.86,1.29,.12],glass)
      for(const t of [-1,1])g.box([x+s*1.25+t*.52,h+4.1+extra,z-1.91],[.21,1.43,.15],0x2d7769)
      g.box([x+s*1.25,h+3.33+extra,z-1.98],[1.26,.18,.38],plank)
    }
  }
  for(let i=0;i<7;i++){
    const x=-25+i*4.8
    g.beveledBox([x,.76,22.65],[4.78,2.74,2.68],0xb8a389)
    g.box([x,2.2,22.65],[4.8,.22,2.75],0xe8d6b1)
    g.post([x,.2,23.91],[x,2.58,23.91],.24,beam)
  }
  for(let i=0;i<10;i++){
    const x=-25+i*3.22
    g.box([x,2.31,21.9],[3.2,.11,1.16],i%2?0xe7ceb0:0xdac19f)
    if(i%3!==1)continue
    g.post([x,2.34,23],[x,5.24,23],.085,ink)
    g.box([x,5.26,23],[.4,.61,.4],0xffcd6c)
    taper(g,x,5.58,23,.41,.08,.37,ink,4)
  }
  for(const x of [-20,-9,2])deck(g,x,1.28,28,2.5,9)
  g.box([-26,6,11],[3.45,10,3.45],ivory)
  g.box([-26,10.15,11],[3.6,1.63,3.58],glass)
  for(const u of [-1.65,1.65])for(const v of [-1.65,1.65])
    g.box([-26+u,10,11+v],[.34,2.1,.34],ivory)
  g.box([-26,11.15,11],[4,.31,4],0xe3b782)
  for(let i=0;i<4;i++){
    const corner=(n:number):Point=>[-26+2.96*Math.cos(n*tau/4+.785),11.3,11+2.96*Math.sin(n*tau/4+.785)]
    g.face(tile,corner(i),corner(i+1),[-26,15.3,11])
  }
}

export function buildLandmarks(bounds?:Boundaries){
  const proportions:Record<string,[number,number]>={
    fire:[1.32,1.62],mine:[1.28,1.25],base:[1.25,1.34],atoll:[1.32,1.35],
    cove:[1.19,1.31],roots:[1.07,1.29],ruins:[1.41,1.53],fish:[1.09,1.28],
    mill:[1.26,1.26],falls:[1.12,1.18]
  }
  const coast=new Group()
  const town=new Geometry()
  waterfront(town)
  mooredVessels(town,bounds)
  deck(town,13,1.45,-85,2.2,20)
  bounds?.rectangle(11.9,-95,14.1,-75)
  for(const x of [-14,-9]){
    deck(town,x,1.4,-73,2.5,7)
    bounds?.rectangle(x-1.25,-76.5,x+1.25,-69.5)
  }
  bounds?.rectangle(-27.4,21.31,6.2,24.16)
  for(const x of [-20,-9,2])bounds?.rectangle(x-1.25,23.5,x+1.25,32.5)
  // Covered pit bays on the western straight, facing the timing pontoon.
  for(const z of [-88,-81,-74]){
    town.box([-177,1,z],[5.5,1.12,6.96],slate)
    for(const x of [-179,-175])for(const v of [-3,3]){
      town.post([x,1.5,z+v],[x,4.62,z+v],.16,tile)
      town.post([x,4.62,z+v],[-177,5.45,z+v],.13,slate)
    }
    for(const d of [-1,1])town.box([-177+d*1.31,5,z],[2.93,.23,7],ivory,[0,0,-d*.34])
    town.box([-174.4,4.46,z],[.19,.58,6.96],tile)
    for(let i=0;i<4;i++)town.box([-178+i,1.98,z],[.82,.92,5.9],i%2?tile:ivory)
    bounds?.rectangle(-179.75,z-3.48,-174.25,z+3.48)
  }
  coast.add(town.build('Harbour quays, vessels and pit bays',true))
  const animate:((t:number)=>void)[]=[]
  for(const [key,{name,anchor}] of Object.entries(landmarks)){
    const site=new Group(), g=new Geometry(), light=new Geometry()
    site.name=name
    const {x,z}=anchor
    site.position.set(x,0,z)
    const [scale,height]=proportions[key]??[1,1]
    site.scale.set(scale,height,scale)
    const block=(u:number,v:number,w:number,d:number)=>
      bounds?.rectangle(x+(u-w/2)*scale,z+(v-d/2)*scale,x+(u+w/2)*scale,z+(v+d/2)*scale)
    switch(key){
      case 'mill': farms(g,site,animate); break
      case 'mine': quarry(g,light); block(0,4,13,7); break
      case 'base': submarine(g); block(0,9,12.8,16); bounds?.circle(x,z+16*scale,1.6*scale); break
      case 'fire': volcano(g,light,site,animate); block(0,0,20,15); block(-12,4.2,7,8.5); block(-10,10.5,2.46,6.3); break
      case 'atoll':
        lagoon(g,site,animate)
        block(0,-2.4,17,1.56)
        block(0,3.9,1.72,11)
        block(0,9,10,1.52)
        block(0,-6,1.8,5.6)
        for(const s of [-1,1]){
          block(s*5,11.9,4.9,4.8)
          block(s*7,0,1.68,5)
          for(const v of [-5,4.8])block(s*7,v,5,5)
        }
        break
      case 'ruins':
        temple(g)
        block(0,0,11.2,11.2)
        block(0,5,2,2.6)
        for(const [u,v] of [[-8,-3],[-8,2],[-8,7],[8,-2],[8,3],[7,7]])block(u,v,1.28,1.28)
        break
      case 'cove': hideout(g,site); block(-7,6,5.7,5.9); block(-13,3,5.7,5.9); block(-1,6,7.1,1.8); block(4,0,3,6); block(5,-8,3.7,2.4); break
      case 'fish': market(g); block(11,5,6,8); block(6,5,4.2,2); block(2,8,4.2,8); block(6,11,3.8,2); break
      case 'falls': falls(g,site,animate); block(0,1,10,5); break
      case 'roots': sanctuary(g); block(-1,7.84,11,1.56); block(-1,3.8,5,7)
        for(const [u,v] of [[-8,1],[-6,4],[6,1],[8,5],[-11,-3],[10,-3],[12,3],[-5,-6],[5,-6]])bounds?.circle(x+u*scale,z+v*scale,1.68*scale)
        break
      case 'race':
        // The two legs of the circuit pass on opposite sides of this pontoon.
        site.position.x+=9.5
        site.scale.x=.8
        grandstand(g)
        block(9.02,1.6,5.7,17.63)
        break
    }
    site.add(g.build(name+' scenery',true))
    if(key==='mine'||key==='fire'){
      const glow=light.build('Mineral glow',false)
      glow.traverse(m=>{
        if(m instanceof Mesh && m.material instanceof MeshStandardMaterial){
          m.material.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
              'totalEmissiveRadiance += diffuseColor.rgb * 1.35;')
          }
        }
      })
      site.add(glow)
    }
    coast.add(site)
  }
  return {coast,update(t:number){for(const move of animate)move(t)}}
}
