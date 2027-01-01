import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, type Group, type Material } from 'three'
import type { Boundaries } from '../navigation/collisions'
import { Geometry, type Point } from '../terrain/geometry'
import { glyphs } from '../locations/home/homeVillage'
import { courseScale, courseXZ, courseTurn, raceEntry, modelPoint, atDistance as sample, gates as worldGates, lapLength as worldLength, nearestLane as nearest, type RacePoint } from './raceCourse'

const gates=worldGates.map(g=>({...g,...modelPoint(g)}))
const raceMark=gates[0]
const lapLength=worldLength/courseScale
function atDistance(d:number){
  const p=sample(d*courseScale)
  return {...modelPoint(p),yaw:p.yaw-courseTurn}
}
function nearestLane(x:number,z:number){
  return {gap:nearest(...courseXZ(x,z)).gap/courseScale}
}
type TrackBounds=Pick<Boundaries,'circle'|'rectangle'|'span'>
type Motion=(t:number,wave?:(x:number,z:number)=>number,player?:RacePoint)=>void
const red=0xce372a,white=0xfff6df,blue=0x2365a1,gold=0xf7b72b,steel=0x58636a
const ink=0x20252c,glass=0x284d5d,stone=0xbab8ac,wood=0xb27b48
const colours=[red,blue,gold,0x329861,0xd7612a,white,0x9c3a89,0x3896ae]
const pi=Math.PI
const letters:typeof glyphs={...glyphs,
  C:[[.7,.82,.53,1,.17,1,0,.8,0,.2,.17,0,.53,0,.7,.18]],
  F:[[.7,1,0,1,0,0],[0,.52,.58,.52]],
  G:[[.7,.8,.54,1,.15,1,0,.79,0,.19,.15,0,.7,0,.7,.49,.37,.49]],
  I:[[.35,0,.35,1],[.11,1,.59,1],[.11,0,.59,0]],
  K:[[0,0,0,1],[.68,1,0,.44],[.24,.64,.71,0]],
  L:[[0,1,0,0,.7,0]],O:[[.15,0,0,.18,0,.82,.15,1,.54,1,.7,.82,.7,.18,.54,0,.15,0]],
  P:[[0,0,0,1,.51,1,.68,.84,.68,.66,.51,.52,0,.52]],
  S:[[.7,.82,.55,1,.16,1,0,.82,.09,.61,.61,.4,.7,.19,.53,0,.16,0,0,.18]],
  '/':[[0,0,.7,1]],'1':[[.11,.8,.39,1,.39,0],[.11,0,.66,0]],
  '2':[[0,.8,.13,1,.57,1,.7,.81,.65,.65,0,0,.7,0]],
}
function label(g:Geometry,title:string,x:number,y:number,z:number,a:number,h:number,color:number){
  for(let i=0;i<title.length;i++)for(const line of letters[title[i]]??[]){
    const point=(j:number):Point=>{
      const u=(i+.15-title.length/2+line[j])*h*.87
      return [x+u*Math.cos(a),y+(line[j+1]-.5)*h,z-u*Math.sin(a)]
    }
    for(let j=2;j<line.length;j+=2)g.post(point(j-2),point(j),h*.054,color)
  }
}

function flag(g:Geometry,x:number,y:number,z:number,h:number,color:number){
  g.post([x,y,z],[x,y+h,z],.035,steel)
  g.face(color,[x,y+h,z],[x+.69,y+h-.16,z-.17],[x+1.23,y+h-.27,z+.06],[x+.69,y+h-.51,z-.17])
  g.face(color,[x,y+h,z],[x+.69,y+h-.51,z-.17],[x,y+h-.57,z])
}

function fan(g:Geometry,x:number,y:number,z:number,id:number){
  const shirt=colours[(id*17+Math.floor(id/3))%colours.length],skin=[0xc38155,0xe1af80,0x915f43][id%3]
  for(const s of [-1,1]){
    g.box([x,y+.18,z+s*.068],[.068,.36,.062],steel)
    g.box([x+.064,y+(id%5===0?.75:.51),z+s*.131],[.058,.276,.056],skin,[0,0,id%5===0?-.52:.52])
  }
  g.box([x,y+.515,z],[.172,.366,.213],shirt)
  g.rock([x,y+.83,z],[.093,.153,.099],skin)
  g.box([x-.017,y+.919,z],[.181,.116,.186],id%4?ink:shirt)
}

function arches(g:Geometry,bounds?:TrackBounds){
  for(const [index,{x,z,title}] of gates.entries()){
    for(const s of [-1,1]){
      const u=x+s*6.42
      bounds?.circle(u,z,.58)
      g.box([u,.15,z],[1.16,.79,1.24],steel)
      if(index){
        g.box([u,1.83,z],[.73,2.79,.89],red)
        g.box([u,3.08,z],[.741,.35,.901],white)
        g.box([x+s*5.64,4.07,z],[.79,2.73,.89],red,[0,0,s*.66])
        for(const d of [-1,1])label(g,String(index),u,1.89,z+d*.455,d<0?pi:0,.58,white)
      }else{
        g.box([u,2.86,z],[.73,5.44,.84],white)
        g.box([u,1.21,z],[.76,.56,.86],red)
      }
    }
    g.box([x,5.1,z],[index?9.94:13.57,1.31,.892],white)
    if(!index){
      g.box([x,5.1,z],[8.91,1.28,.91],ink)
      for(const s of [-1,1])for(let i=0;i<7;i++)for(let j=0;j<4;j++)
        g.box([x+s*(4.646+i*.325),4.613+j*.325,z],[.328,.326,.918],(i+j)%2?ink:white)
      for(let j=-1;j<=1;j++){
        g.box([x+j*2.15,4.128,z],[1.96,.58,.45],ink)
        for(let i=-2;i<=2;i++)g.post([x+j*2.15+i*.338,4.13,z-.26],[x+j*2.15+i*.338,4.13,z+.26],.104,j===0?0x57c879:red)
      }
    }
    for(const d of [-1,1])label(g,title,x,5.1,z+d*.47,d<0?pi:0,.658,index?ink:white)
    bounds?.span(x-6.42,z-.46,x+6.42,z+.46,index?4.41:3.83)
  }
  const {x,z}=raceMark
  for(let i=0;i<32;i++)for(let j=0;j<2;j++)g.box([x+(i-15.5)*.374,.251,z+j*.374],[.375,.025,.375],(i+j)%2?white:ink)
  for(let i=0;i<4;i++)for(const s of [-1,1]){
    const u=x+s*2.64,v=z-2.14-i*2.63
    g.box([u,.249,v],[2.24,.027,.084],white)
    for(const d of [-1,1])g.box([u+d*1.08,.249,v-.43],[.08,.027,.91],white)
  }
  for(let i=6;i<lapLength-10;i+=11){
    const {x,z,yaw}=atDistance(i)
    const arrow=(u:number,v:number):Point=>[x+Math.cos(yaw)*u+Math.sin(yaw)*v,.248,z-Math.sin(yaw)*u+Math.cos(yaw)*v]
    for(const s of [-1,1])g.face(0xc4f4e4,arrow(0,1.4),arrow(1.11*s,-.53),arrow(1.11*s,-1.09),arrow(0,.77))
  }
}

function stands(g:Geometry,bounds?:TrackBounds){
  for(const z of [-79.4,-65.52]){
    bounds?.rectangle(-176.9,z-6.52,-168.97,z+6.52)
    for(let row=0;row<8;row++){
      const x=-169.4-row*.84,y=1.61+.465*row
      g.box([x,y/2,z],[.854,y,12.92],row%2?stone:0x9ea1a0)
      for(let i=0;i<25;i++){
        const id=row*25+i
        if(i===12||id%13===2)continue
        fan(g,x,y,z-6+i*.502,id+(z< -70?1:9))
      }
    }
    for(const s of [-1,1]){
      const v=z+s*6.33
      g.post([-175.91,1,v],[-175.91,6.57,v],.112,steel)
      g.post([-175.91,4.6,v],[-169.34,6.87,v],.083,steel)
      g.post([-175.91,6.57,v],[-169.16,6.87,v],.103,steel)
    }
    g.box([-172.52,6.81,z],[7.46,.206,13.36],white,[0,0,.048])
    for(let i=0;i<4;i++)flag(g,-172.8,6.86,z-5.4+i*3.44,1.83,[red,blue,gold,red][i])
  }
  for(let i=0;i<39;i++){
    const z=-91+i*.81
    g.post([-168.39,1,z],[-168.39,3.11,z],.037,steel)
    g.post([-168.39,3.11,z],[-168.11,3.48,z],.034,steel)
  }
  for(let j=0;j<9;j++)g.post([-168.39,1.41+j*.208,-91],[-168.39,1.41+j*.208,-60.2],.012,steel)
  const x=-172.59,z=-89.51
  g.box([x,4.79,z],[4.83,8.32,4.71],stone)
  for(const y of [3.08,6.09]){
    g.box([x,y,z],[4.91,1.17,4.79],glass)
    for(let i=-2;i<=2;i++){
      g.box([x+2.47,y,z+i*.86],[.041,1.21,.087],steel)
      g.box([x+i*.86,y,z+2.41],[.088,1.21,.052],steel)
    }
  }
  g.box([x+2.51,6.19,z],[.218,3.29,4.52],ink)
  label(g,'TIMING',x+2.644,7.33,z,pi/2,.426,white)
  for(let j=0;j<5;j++)for(let i=0;i<10;i++)
    g.box([x+2.636,6.76-j*.424,z+1.63-i*.364],[.042,.157,i%3?.22:.135],i<3?colours[j]:gold)
  g.box([x,9,z],[5.43,.26,5.33],white)
  g.box([x,9.78,z],[3.83,1.43,3.83],stone)
  g.box([x,10.89,z],[4.16,1.42,4.16],glass)
  for(let i=-2;i<=2;i++)for(const s of [-1,1]){
    g.box([x+s*2.1,10.89,z+i*.98],[.09,1.51,.105],steel)
    g.box([x+i*.98,10.89,z+s*2.1],[.105,1.51,.09],steel)
  }
  g.box([x,11.71,z],[4.71,.22,4.67],white)
  for(let i=-1;i<=1;i++)g.post([x+i,11.7,z],[x+i,14.91-Math.abs(i)*1.65,z],.046,steel)
  g.post([x+1,12,z+.8],[x+1.34,12.56,z+.97],.486,white)
}

function pontoon(g:Geometry,bounds:TrackBounds|undefined,x:number,z:number,w:number,d:number,y=.91){
  bounds?.rectangle(x-w/2,z-d/2,x+w/2,z+d/2)
  g.box([x,y-.19,z],[w,.26,d],0x74462a)
  const along=w>d,n=Math.ceil(Math.max(w,d)/.273)
  for(let i=0;i<n;i++){
    const t=(i+.5)/n-.5
    g.box([x+(along?w*t:0),y-.047,z+(along?0:d*t)],[along?w/n-.012:w,.095,along?d:d/n-.012],i%3?wood:0xc68b52)
  }
  for(const s of [-1,1])for(let i=0;i<=Math.ceil(n/6);i++){
    const t=i/Math.ceil(n/6)-.5
    const u=x+(w-.18)*(along?t:s*.5),v=z+(d-.18)*(along?s*.5:t)
    g.post([u,-1.48,v],[u,y+.28,v],.092,0x74462a)
  }
}

function pits(g:Geometry,bounds?:TrackBounds){
  pontoon(g,bounds,-152.27,-66.49,2.36,14.44)
  for(const v of [-73.18,-67.8,-61.95])pontoon(g,bounds,-148.51,v,5.26,1.01)
  for(let i=0;i<7;i++)fan(g,-152.44,.91,-72.15+i*1.84,i)
  bounds?.rectangle(-154,-88.88,-147.48,-73.72)
  g.box([-150.74,.12,-81.3],[6.52,1.84,15.16],stone)
  g.box([-153.94,1.48,-81.3],[.187,.94,15.16],white)
  for(const [v,tint] of [[-76.13,white],[-80.33,blue],[-84.47,gold]]){
    for(const a of [-1,1])for(const b of [-1,1]){
      const x=-150.34+a*1.56,z=v+b*1.57
      g.post([x,1,z],[x,3.21,z],.052,steel)
      g.face(tint,[x,3.21,z],[x,3.21,v-b*1.57],[-150.34,4.06,v])
      g.face(tint,[x,3.21,z],[-150.34-a*1.56,3.21,z],[-150.34,4.06,v])
    }
    g.box([-150.53,1.48,v],[1.47,.88,.66],steel)
    for(let j=0;j<3;j++){
      g.box([-152.72,1.47,v-.78+j*.78],[.81,.83,.72],tint)
      for(const s of [-1,1])g.post([-152.97,1.13,v-.78+j*.78+s*.22],[-152.43,1.13,v-.78+j*.78+s*.22],.102,ink)
    }
    fan(g,-149.31,1.04,v+1,3)
  }
  for(const [x,z] of [[-150,-87.52],[-152.43,-63.66]]){
    g.box([x,1.18,z],[1.13,.58,1.13],gold)
    g.post([x,1.38,z],[x,4.61,z],.143,gold)
    g.post([x,4.06,z],[x+1.33,4.66,z],.107,gold)
    g.box([x+1.42,4.66,z],[3.24,.231,.196],gold)
    g.post([x+2.93,4.66,z],[x+2.93,2.56,z],.024,ink)
    g.ring([x+2.93,2.46,z],[.14,.14,.19],ink)
  }
  for(let i=0;i<19;i++){
    const d=i*.99
    for(const z of [-51.03,-96]){
      const a=d/13
      const x=-148-19.99*Math.sin(a),v=z===-96?-83-19.99*Math.cos(a):-64+19.99*Math.cos(a)
      g.ring([x,.61,v],[.443,.443,1.41],ink,[pi/2,0,0])
    }
  }
}

function lookout(g:Geometry,x:number,z:number){
  for(const a of [-1,1])for(const b of [-1,1]){
    const u=x+a*.736,v=z+b*.736
    g.post([u,.4,v],[u,6.44,v],.085,steel)
    for(let i=0;i<3;i++)g.post([u,1+i*1.79,v],[x+b*.736,2.79+i*1.79,z-a*.736],.055,steel)
  }
  g.box([x,6.61,z],[2.16,.89,2.16],white)
  g.box([x,7.51,z],[2.05,.956,2.05],glass)
  for(const s of [-1,1]){
    for(const t of [-1,1])g.post([x+s*1.03,6.98,z+t*1.03],[x+s*1.03,8.09,z+t*1.03],.067,white)
    g.face(white,[x+1.35*s,8,z+1.35],[x+1.35*s,8,z-1.35],[x,8.65,z])
    g.face(white,[x+1.35,8,z+1.35*s],[x-1.35,8,z+1.35*s],[x,8.65,z])
  }
}

function spectators(g:Geometry,bounds?:TrackBounds){
  lookout(g,-114.4,-48.78)
  lookout(g,-143.46,-35.6)
  // The walkway clears the whole race lane. Stairs begin behind the rails.
  const z=-43
  for(let i=0;i<59;i++){
    const x=-108.25+i*.25
    g.box([x,4.77,z],[.239,.159,2.39],i%2?wood:0xcf9157)
    if(i%3===0)for(const s of [-1,1])g.post([x,4.8,z+s*1.13],[x,5.72,z+s*1.13],.041,steel)
  }
  for(const s of [-1,1]){
    g.post([-108.38,5.72,z+s*1.13],[-93.62,5.72,z+s*1.13],.047,wood)
    g.box([-101,4.56,z+s*1.08],[14.78,.293,.19],0x74492d)
    for(const t of [-1,1])g.post([-101+s*7.34,-1.43,z+t],[-101+s*7.34,4.77,z+t],.121,wood)
  }
  bounds?.span(-108.39,z-1.21,-93.61,z+1.21,4.4)
  for(let i=0;i<14;i++)g.box([-108.52-i*.31,4.65-.255*i,z],[.32,.31,2.37],wood)
  bounds?.rectangle(-112.89,-44.2,-108.15,-41.8)
  pontoon(g,bounds,-93.46,-43,1.22,6.07,4.83)
  for(let i=0;i<11;i++)g.box([-93.46,4.51-.32*i,-46.18-i*.26],[1.23,.34,.27],wood)
  pontoon(g,bounds,-93.46,-50.21,1.26,2.77,1.11)
  bounds?.rectangle(-94.1,-49,-92.81,-45.9)
  for(const [x,deckZ] of [[-138,-60.26],[-119,-74.8],[-153,-41]]){
    pontoon(g,bounds,x,deckZ,7.04,2.08)
    for(const s of [-1,1])flag(g,x+3*s,.94,deckZ,3.83,s<0?red:gold)
    for(let i=0;i<6;i++)fan(g,x-1.97+i*.78,.92,deckZ,i+4)
  }
  for(const [x,v] of [[-143,-32.4],[-171,-56]]){
    for(let i=0;i<4;i++){
      g.box([x,1.07+i*.31,v+i*.67],[6.87,.63+i*.16,.677],steel)
      for(let j=0;j<12;j++)fan(g,x-3.07+j*.545,1.4+i*.39,v+i*.67,j+i)
    }
    for(const s of [-1,1])flag(g,x+s*3.27,1.31,v+2.1,3.9,s<0?blue:red)
  }
  for(const [x,v] of [[-128,-56],[-135,-61],[-119,-56],[-111,-74],[-101,-18],[-153,-35],[-166,-47]]){
    if(nearestLane(x,v).gap<7.8)continue
    g.post([x,-.42,v],[x,.31,v],.399,red)
    g.post([x,.31,v],[x,.84,v],.238,white)
    g.post([x,.84,v],[x,1.26,v],.185,red)
    bounds?.circle(x,v,.39)
  }
  for(const s of [-1,1])g.box([-127+s*2.14,2.14,-14.92],[.242,3.97,.254],0x6a462c)
  for(let j=0;j<4;j++)g.beveledBox([-127,2.28+j*.553,-14.7],[5.89,.544,.246],j%2?wood:0x95633c)
  label(g,'RACING',-127,3.64,-14.54,0,.873,white)
  label(g,'TRACK',-127,2.55,-14.54,0,.864,white)
  pontoon(g,bounds,-132.1,-11.69,1.21,6)
  pontoon(g,bounds,-129.86,-9.26,4.49,1.04)
}

function shoreline(g:Geometry,bounds?:TrackBounds){
  // The slip sits outside the barrier so it can't interrupt a timed run.
  const x=-148,z=-38.17
  bounds?.rectangle(x-1.85,z-3.15,x+1.85,z+3.15)
  g.box([x,.42,z],[3.61,.22,6.41],0x4f8eac,[-.26,0,0])
  for(const s of [-1,1]){
    const u=x+s*1.74
    g.face(steel,[u,-.47,z-3.13],[u,1.23,z+3.11],[u,-.47,z+3.11])
    g.post([u,-.26,z-3.13],[u,1.36,z+3.11],.062,white)
    for(let j=0;j<3;j++){
      const v=z-.41+j*.67
      g.post([x,.57+j*.177,v],[x+s*.76,.66+j*.177,v+.351],.055,white)
    }
  }
  for(const [u,v,r] of [[-174,-52,2.7],[-164,-48,1.67],[-157,-106,2.2],
    [-144,-107,1.63],[-116,-41,1.46],[-113,-54,1.84],[-137,-33,1.38],
    [-126,-20,1.79],[-124,-13,1.14],[-132,-14,1.29],[-123,-19,1.11]]){
    for(let i=0;i<5;i++){
      const a=i*2.4,scale=r*(1-i*.13)
      const px=u+Math.cos(a)*r*.19*i,pz=v+Math.sin(a)*r*.23*i
      if(nearestLane(px,pz).gap<7.12+scale)continue
      g.rock([px,.42,pz],[scale,scale*1.04,scale*.93],i%2?0x917961:0x827565,[.19,a,.16])
      bounds?.circle(px,pz,scale*.91)
    }
  }
}

function hydroplane(color:number){
  const g=new Geometry()
  const profile=[[-1.92,.61,.29],[-1.21,.697,.38],[.47,.64,.396],[1.47,.397,.333],[2.25,.025,.246]]
  const q=(i:number,s:number,h:number):Point=>[profile[i][1]*s,profile[i][2]*h,profile[i][0]]
  for(let i=0;i<profile.length-1;i++)for(const s of [-1,1]){
    g.face(white,q(i,s*.76,-.54),q(i,s,.49),q(i+1,s,.49),q(i+1,s*.76,-.54))
    g.face(color,q(i,s,.49),q(i,s,1),q(i+1,s,1),q(i+1,s,.49))
    g.face(color,q(i,s,1),q(i,s*.14,1.17),q(i+1,s*.14,1.17),q(i+1,s,1))
    g.face(white,q(i,0,1.18),q(i,s*.14,1.17),q(i+1,s*.14,1.17),q(i+1,0,1.18))
  }
  g.box([0,.14,-1.895],[1.18,.36,.068],color)
  g.beveledBox([0,.507,-.34],[.84,.191,1.51],ink)
  g.face(glass,[-.44,.512,.55],[.44,.512,.55],[.39,.843,.21],[-.39,.843,.21])
  for(const s of [-1,1]){
    g.face(glass,[s*.44,.512,.55],[s*.39,.843,.21],[s*.382,.544,-.52])
    g.beveledBox([s*.308,.255,-2.04],[.31,.41,.394],steel)
    g.post([s*.31,.326,-1.44],[s*.31,.651,-1.54],.036,steel)
  }
  g.box([0,.66,-1.56],[1.33,.062,.21],color)
  g.rock([0,.754,-.34],[.191,.233,.212],color)
  g.rock([0,.996,-.28],[.151,.166,.168],white)
  g.rock([0,1.014,-.168],[.14,.077,.069],ink)
  return g.build('Racing hydroplane',true)
}

function racingFleet(site:Group,bounds:TrackBounds|undefined,animate:Motion[]){
  for(const [i,z] of [-71.96,-69.27,-66.42,-63.69,-60.71].entries()){
    const boat=hydroplane(colours[i])
    site.add(boat)
    boat.position.set(-148.48,0,z)
    boat.rotation.set(0,pi/2,0,'YXZ')
    bounds?.rectangle(-150.52,z-.71,-146.17,z+.71)
    animate.push((t,wave)=>{
      boat.position.y=wave?.(...courseXZ(-148.48,z))??0
      boat.rotation.z=.03*Math.sin(t*1.52+z)
    })
  }
  // Non-contact pace boats. Keep the driver's immediate steering area clear.
  for(let i=0;i<8;i++){
    const boat=hydroplane(colours[i]),offset=i%2?2.45:-2.45
    const materials=new Set<Material>()
    boat.traverse(node=>{
      node.userData.ignoreCamera=true
      node.userData.moving=true
      if(node instanceof Mesh&&!Array.isArray(node.material))materials.add(node.material)
    })
    for(const material of materials)material.transparent=true
    const trail=new BufferGeometry()
    const vertices=new BufferAttribute(new Float32Array(22*4*3),3)
    const triangles:number[]=[]
    for(let j=0;j<21;j++)for(const s of [0,2]){
      const k=j*4+s
      triangles.push(k,k+1,k+4,k+4,k+1,k+5)
    }
    trail.setAttribute('position',vertices)
    trail.setIndex(triangles)
    const spray=new Mesh(trail,new MeshBasicMaterial({color:0xe3ffff,side:DoubleSide,transparent:true,depthWrite:false}))
    spray.name='Curved propeller wash'
    spray.userData.ignoreCamera=true
    spray.frustumCulled=false
    site.add(spray)
    site.add(boat)
    const lane=(distance:number,spread=0)=>{
      const p=atDistance(distance)
      return {x:p.x+(offset+spread)*Math.cos(p.yaw),z:p.z-(offset+spread)*Math.sin(p.yaw)}
    }
    const initial=lane(i*lapLength/8)
    boat.position.set(initial.x,0,initial.z)
    animate.push((t,wave,player)=>{
      if(player&&player.x>raceEntry.x+105){
        boat.visible=spray.visible=false
        return
      }
      const distance=i*lapLength/8+t*(i%2?9.9:9.32)
      const a=lane(distance-1.58),b=lane(distance+1.58)
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2
      const [wx,wz]=courseXZ(x,z)
      const separation=player?Math.hypot(player.x-wx,player.z-wz):30
      const opacity=Math.max(0,Math.min(1,(separation-5)/5))
      boat.visible=opacity>0
      spray.visible=boat.visible&&t!==0&&separation<172
      if(!boat.visible)return
      for(const material of materials)material.opacity=opacity
      boat.position.set(x,(wave?.(wx,wz)??0)+.057,z)
      boat.rotation.set(-.046,Math.atan2(b.x-a.x,b.z-a.z),.032*Math.sin(t*3+i),'YXZ')
      boat.scale.setScalar(.86)
      spray.material.opacity=.63*opacity
      if(!spray.visible)return
      for(let j=0;j<22;j++){
        const w=.24*(1-j/22)*(.84+.27*Math.cos(j*2-t*11))
        const p=atDistance(distance-1.68-j*.31),c=Math.cos(p.yaw),s=Math.sin(p.yaw)
        for(let k=0;k<4;k++){
          const spread=(k<2?-1:1)*(.31+j*.061+(k%2?1:-1)*w)
          const u=p.x+(offset+spread)*c,v=p.z-(offset+spread)*s
          vertices.setXYZ(j*4+k,u,(wave?.(...courseXZ(u,v))??0)+.052,v)
        }
      }
      vertices.needsUpdate=true
    })
  }
}

export function racingTrack(site:Group,g:Geometry,world:Boundaries|undefined,animate:Motion[]){
  // Model east becomes world north. Swap the X endpoints for ordered bounds.
  const bounds:TrackBounds|undefined=world&&{
    rectangle:(a,b,c,d)=>world.rectangle(...courseXZ(c,b),...courseXZ(a,d)),
    circle:(x,z,r)=>world.circle(...courseXZ(x,z),r*courseScale),
    span:(a,b,c,d,h)=>world.span(...courseXZ(c,b),...courseXZ(a,d),h),
  }
  arches(g,bounds)
  stands(g,bounds)
  pits(g,bounds)
  spectators(g,bounds)
  shoreline(g,bounds)
  racingFleet(site,bounds,animate)
}
