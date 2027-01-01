import type { Boundaries } from '../navigation/collisions'
import { Geometry, type Point, randomSequence } from '../terrain/geometry'
import { glyphs } from './home/homeVillage'
import { channel, projectDisplay, world } from '../world/world'

const ink = 0x243e46, teal = 0x156162, brass = 0xe6aa51, cream = 0xffedc5
const iron = 0x435562, slate = 0x425660, rust = 0xb55738, glass = 0x437985
const yellow = 0xd69932
const letters = {
  ...glyphs,
  L: [[0,1,0,0,.7,0]],
  D: [[0,0,0,1,.5,1,.7,.8,.7,.2,.5,0,0,0]],
  P: [[0,0,0,1,.5,1,.7,.8,.7,.63,.5,.46,0,.46]],
  O: [[0,.2,0,.8,.2,1,.5,1,.7,.8,.7,.2,.5,0,.2,0,0,.2]],
  J: [[.15,1,.65,1,.65,.2,.5,0,.17,0,0,.2]],
  C: [[.7,.84,.53,1,.17,1,0,.82,0,.18,.17,0,.53,0,.7,.16]],
  S: [[.7,.84,.55,1,.16,1,0,.84,0,.65,.18,.51,.53,.49,.7,.35,.7,.16,.54,0,.16,0,0,.16]],
  I: [[.35,1,.35,0],[.1,1,.6,1],[.1,0,.6,0]],
  '>': [[0,.5,.8,.5],[.44,.89,.83,.5,.44,.11]],
} satisfies Record<string, number[][]>

function board(g: Geometry, text: string, x: number, y: number, z: number, size: number) {
  const width = (text.length + .55) * size
  g.beveledBox([x,y,z],[width,size*1.62,.18],darkWood)
  g.box([x,y-size*.765,z+.095],[width,.05,.04],brass)
  const alphabet: Record<string, number[][]> = letters
  for (let i=0; i<text.length; i++) {
    const left = x + (i - text.length/2 + .15)*size
    for (const line of alphabet[text[i]] ?? []) {
      for (let n=2; n<line.length; n+=2) {
        const [a,b,c,d] = line.slice(n-2,n+2)
        g.box([left+(a+c)*size/2,y+(b+d-1)*size/2,z+.12],
          [(Math.hypot(c-a,d-b)+.09)*size,.13*size,.064],text[i]==='>' ? yellow : cream,
          [0,0,Math.atan2(d-b,c-a)])
      }
    }
  }
}

const deck=1.5
const wood=0x885333, darkWood=0x623f2c, rubber=0x2d3030, frame=0x746f65
const timber=[0xad7549,0xc18c59,0xb8804f,0xcd9862]
const zinc=[0x737a7d,0x8c9091,0x7f8585,0x909596]
const wall=0xe0d2b7

function crate(g:Geometry,x:number,y:number,z:number,size:number){
  const r=size/2
  g.box([x,y+r,z],[size,size,size],wood)
  for(const side of [-1,1]){
    for(let j=-2;j<=2;j++){
      const shift=j*size/5
      g.box([x+shift,y+r,z+side*r],[.188*size,size,.045],timber[(j+2)%4])
      g.box([x+side*r,y+r,z+shift],[.045,size,.188*size],timber[(j+2)%4])
      g.box([x+shift,y+size,z],[.189*size,.051,size],timber[(j+3)%4])
    }
    for(const t of [-1,1]){
      g.box([x+r*side,y+r,z+r*t],[.1,size+.08,.1],timber[3])
      g.box([x,y+r+r*t,z+side*r],[size,.1,.109],timber[3])
      g.box([x+side*r,y+r+r*t,z],[.109,.1,size],timber[3])
    }
    g.post([x-r,y+.047,z+side*(r+.04)],[x+r,y+size-.047,z+side*(r+.04)],.054,wood)
    g.post([x+side*(r+.04),y+.047,z-r],[x+side*(r+.04),y+size-.047,z+r],.054,wood)
  }
}

function freightBox(g:Geometry,x:number,y:number,z:number,w:number,h:number,d:number,color:number){
  g.beveledBox([x,y+h/2,z],[w,h,d],color)
  const ribs=Math.ceil(d/.29)
  for(let j=0;j<ribs;j++){
    const v=z+d*((j+.5)/ribs-.5)
    for(const s of [-1,1])g.box([x+s*w/2,y+h/2,v],[.069,h-.14,.104],color)
    g.box([x,y+h,v],[w-.16,.047,.086],color)
  }
  for(const s of [-1,1]){
    g.box([x+s*w*.25,y+h/2,z+d/2],[w*.48,h-.1,.057],iron)
    g.box([x+s*w*.25,y+h/2,z+d/2+.034],[w*.46,h-.17,.061],color)
    for(const k of [.14,.38]){
      const u=x+w*s*k
      g.post([u,y+.09,z+d/2+.081],[u,y+h-.09,z+d/2+.081],.031,0xc8c4b5)
      g.box([u,y+h*.38,z+d/2+.118],[.2,.045,.049],iron)
    }
    for(const t of [-1,1])g.box([x+s*w*.47,y+h,z+t*d*.48],[.16,.085,.16],iron)
  }
}

function barrel(g:Geometry,x:number,z:number,color=wood){
  g.post([x,deck,z],[x,deck+1.03,z],.39,color)
  for(const h of [.09,.48,.87])g.post([x,deck+h,z],[x,deck+h+.071,z],.416,color===rust?cream:rubber)
  g.post([x,deck+1.03,z],[x,deck+1.062,z],.337,color)
}

function ropeRail(g:Geometry,x:number,z:number,endX:number,endZ:number){
  const n=Math.ceil(Math.hypot(x-endX,z-endZ)/2.61)
  const p=(t:number,h:number):Point=>[x+t*(endX-x),deck+h,z+t*(endZ-z)]
  for(let i=0;i<=n;i++){
    g.post(p(i/n,0),p(i/n,1.07),.102,wood)
    if(i===n)break
    for(const h of [.53,.96])for(let j=0;j<6;j++){
      const curve=(k:number)=>p((i+k/6)/n,h-.14*Math.sin(k*Math.PI/6))
      g.post(curve(j),curve(j+1),.029,darkWood)
    }
  }
}

function waterfront(g:Geometry){
  const random=randomSequence(2204)
  const [[west,,east,south],[a,b,c,d]]=world.projects.boundaries.piers
  // Paving extends seamlessly across the working apron and the land behind it.
  g.box([-1,.21,-85.175],[34,2.37,33.65],0x8b796a)
  const width=(east-west)/14,depth=(south+102)/14
  for(let i=0;i<14;i++)for(let j=0;j<14;j++){
    g.box([west+(i+.5)*width,1.436,-102+(j+.5)*depth],[width-.019,.128,depth-.019],
      [0xd3bea2,0xdcc9b3,0xd1bda5,0xd8c6af][Math.floor(random()*4)])
  }
  for(let j=0;j<14;j++){
    const u=west+(j+.5)*width
    g.box([u,.98,south],[width-.015,.92,.2],0xb6a28d)
    g.post([u,-1,south+.08],[u,1.74,south+.08],.172,darkWood)
    if(j!==13)g.post([u,-.37,south+.08],[u+width,1.15,south+.08],.131,wood)
    if(j%2&&Math.abs(u+10)>1.5){
      g.post([u,1.51,south-.46],[u,1.88,south-.46],.139,ink)
      g.post([u,1.86,south-.46],[u,1.96,south-.46],.22,iron)
    }
  }
  const x=(a+c)/2
  for(let i=0;i<24;i++){
    const z=b+(d-b)*(i+.5)/24
    g.box([x,1.362,z],[c-a,.25,(d-b)/24-.016],timber[i%4])
    for(const u of [a+.34,c-.34])g.post([u,1.48,z],[u,1.507,z],.036,iron)
  }
  for(const u of [a+.15,c-.15]){
    g.box([u,1.06,(b+d)/2],[.26,.35,d-b],darkWood)
    for(let j=0;j<5;j++){
      const v=b+.18+(d-b-.36)*j/4
      g.post([u,-1.25,v],[u,1.79,v],.153,wood)
      for(let k=0;k<3;k++)g.ring([u,1.55+k*.049,v],[.158,.158,.15],0xdebc87,[Math.PI/2,0,0])
    }
  }
  ropeRail(g,-17.76,-69,-17.76,-83)
  ropeRail(g,-17.75,-68.71,-13.6,-68.71)
  ropeRail(g,9.3,-68.65,15.76,-68.65)
  for(const z of [-73.4,-94.4])for(const r of [.68,.81])
    g.post([10.8,1.5,z],[10.8,r===.68?1.531:1.518,z],r,r===.68?0x948b7a:frame)
}

// All the loading doors share one profile. The open bays are recessed behind the jambs.
function bay(g:Geometry,x:number,z:number,angle:number,open:boolean){
  const sin=Math.sin(angle),cos=Math.cos(angle)
  const part=(u:number,y:number,v:number,w:number,h:number,d:number,tint:number)=>
    g.box([x+u*cos+v*sin,y,z-u*sin+v*cos],[w,h,d],tint,[0,angle,0])
  part(0,3.65,-.87,4.34,4.38,.09,0x2c2521)
  for(const side of [-1,1]){
    part(side*2.18,3.75,-.37,.19,4.5,1.32,frame)
    part(side*2.34,3.71,.11,.16,4.48,.23,0xb6aa94)
    part(side*2.32,2.11,.34,.16,1.17,.16,iron)
    for(let j=0;j<3;j++)part(side*2.32,1.69+j*.35,.34,.18,.13,.18,yellow)
  }
  part(0,5.97,.18,4.93,.31,.52,slate)
  for(let j=0;j<(open?5:19);j++){
    part(0,5.72-.222*j,.04,4.21,.218,.131,j%2?0x969489:0x84837e)
    part(0,5.64-.222*j,.112,4.21,.044,.069,frame)
  }
  part(0,6.48,.17,.15,.19,.48,iron)
  part(0,6.38,.47,.47,.18,.39,slate)
  part(0,6.27,.47,.38,.06,.32,0xffdd8a)
  if(open)crate(g,x-.26*sin,deck,z-.26*cos,1.49)
}

function factory(g:Geometry){
  const x=display.x, front=-77.36, back=-102, z=(front+back)/2, depth=front-back
  const eave=8.33
  // Deep doorways and a stepped clerestory make the shed legible from the launch.
  g.box([x,4.91,z-.66],[11.7,6.79,depth-1.31],wall)
  for(const s of [-1,1]){
    const side=x+6.9*s
    const u=x+3.39*s
    bay(g,u,front,0,s===1)
    for(const k of [-1,1])g.box([u+k*2.84,4.92,front-.64],[1.26,6.82,1.29],wall)
    g.box([u,7.09,front-.64],[6.84,2.55,1.29],wall)
    g.box([side,4.88,front],[.21,6.76,.23],frame)
    g.box([side,8.17,front+.03],[.23,.24,.29],iron)
    g.face(wall,[x-6.91,eave,z+s*depth/2],[x+6.91,eave,z+s*depth/2],[x,10.96,z+s*depth/2])
    g.box([x,10.34,z+s*(depth/2+.005)],[4.26,2.37,.086],wall)
    const end=z+s*depth/2
    g.face(wall,[x-2.13,11.26,end],[x+2.13,11.26,end],[x,11.95,end])
    for(const sign of [-1,1]){
      g.post([x+7.15*sign,8.28,end+s*.12],[x+2.1*sign,10.05,end+s*.12],.085,frame)
      g.post([x+2.18*sign,11.19,end+s*.12],[x,11.93,end+s*.12],.081,frame)
    }
    const span=5.22,slope=Math.atan2(1.83,span)
    const roof=(u:number,y:number,size:number,pitch:number)=>{
      const p:Point=[u,y,z]
      g.box(p,[size,.18,depth+.77],zinc[0],[0,0,-s*pitch])
      for(let i=0;i<=91;i++){
        const v=back-.36+(depth+.72)*i/91
        g.box([u,y+.115,v],[size+.006,.063,.06],zinc[2+i%2],[0,0,-s*pitch])
      }
    }
    roof(x+s*4.66,9.15,Math.hypot(span,1.83),slope)
    roof(x+s*1.12,11.54,2.43,.318)
    g.box([x+s*2.08,10.48,z],[.17,1.4,depth],frame)
    for(let i=0;i<6;i++){
      const v=front-depth*(i+.5)/6
      g.box([x+s*2.19,10.58,v],[.085,.84,3.79],ink)
      for(let k=-3;k<=3;k++)g.box([x+s*2.24,10.58,v+k*.518],[.064,.69,.457],0x455866)
    }
    for(let i=0;i<6;i++){
      const v=front-depth*(i+.5)/6,door=i===2&&s===1
      if(!door){
        g.box([side-s*.55,4.9,v],[1.09,6.79,depth/6+.012],wall)
        g.box([side+s*.052,6.84,v],[.095,1.54,3.39],ink)
        for(let k=-3;k<=3;k++)for(const y of [6.53,7.16])
          g.box([side+s*.11,y,v+k*.457],[.062,.551,.405],0x49545a)
        g.box([side+s*.13,6.02,v],[.31,.14,3.56],0xb5aa9a)
      }else{
        g.box([side-.53,7.12,v],[1.11,2.46,4.12],wall)
        bay(g,side,v,Math.PI/2,true)
      }
      g.box([side,4.91,v-depth/12],[.34,6.81,.225],frame)
      if(i===1||i===4)g.box([x+s*4.53,9.43,v],[2.04,.12,1.13],0xaeb9ba,[0,0,-s*slope])
    }
  }
  g.box([x,11.96,z],[.31,.19,depth+.92],slate)
  g.box([x,9.71,front+.11],[1.6,1.61,.21],frame)
  for(let j=0;j<7;j++)g.box([x,9.11+j*.194,front+.255],[1.47,.091,.16],iron,[.31,0,0])
  g.box([x,4.98,front+.047],[.21,6.94,.15],frame)
  g.box([8.61,2.86,-79.57],[.17,2.72,1.22],frame)
  g.box([8.72,2.83,-79.57],[.08,2.59,1.05],0x66747a)
  g.post([8.75,2.72,-79.22],[8.86,2.72,-79.22],.064,brass)
  for(const v of [-77.61,-102]){
    g.post([8.69,1.56,v],[8.69,8.24,v],.078,slate)
    for(const h of [2.1,4.4,7.8])g.post([8.69,h,v],[8.69,h+.11,v],.114,iron)
  }
  // Receiving office, flues and sheltered drums on the east elevation.
  g.box([10.01,3.23,-96.26],[3.24,3.5,7.27],0xc2b69e)
  g.box([11.69,2.94,-93.74],[.14,2.88,1.4],frame)
  for(const v of [-96.17,-98.26]){
    g.box([11.69,3.85,v],[.14,.91,1.54],ink)
    for(const a of [-.46,0,.46])g.box([11.79,3.85,v+a],[.06,.72,.39],glass)
  }
  for(let j=0;j<30;j++)g.box([10.1,5.17,-100.21+j*.27],[3.95,.16,.254],zinc[j%3],[0,0,-.14])
  for(const v of [-100.66,-101.43]){
    g.post([8.45,7.4,v],[10.18,7.4,v],.21,iron)
    g.post([10.18,1.57,v],[10.18,7.43,v],.216,slate)
    for(const h of [2.14,5.7,7.33])g.post([10.18,h,v],[10.18,h+.141,v],.265,0xa9a49b)
  }
  for(const v of [-90.36,-92.06])g.post([10.18,deck,v],[10.18,3.58,v],.077,iron)
  g.box([9.46,3.66,-91.21],[2.09,.16,2.17],slate,[0,0,-.12])
  for(const v of [-90.77,-91.69])barrel(g,9.57,v,rust)
}

function gantry(g: Geometry) {
  const { x,z } = channel.crane
  for (const dx of [-1.45,1.45]) {
    g.box([x+dx,1.565,z],[.19,.15,10.2],iron)
    for(const dz of [-2.04,-1.19,1.19,2.04]){
      g.post([x+dx-.23,1.88,z+dz],[x+dx+.23,1.88,z+dz],.28,rubber)
      g.post([x+dx-.26,1.88,z+dz],[x+dx+.26,1.88,z+dz],.135,brass)
    }
    for (const dz of [-1.62,1.62]) {
      g.beveledBox([x+dx,1.83,z+dz],[.85,.73,.87],slate)
      g.post([x+dx,2,z+dz],[x+dx*.55,7.67,z+dz*.5],.32,yellow)
      g.post([x+dx,2.38,z+dz],[x-dx*.55,6.97,z+dz*.5],.106,0xd38322)
      g.post([x+dx,2.38,z+dz],[x+dx*.55,6.97,z-dz*.5],.1,0xd78b1b)
      for (const h of [1.69,1.97]) g.box([x+dx,h,z+dz],[.86,.09,.88],yellow)
    }
  }
  for (const dx of [-.3,.3]) g.post([x+dx,1.5,z+1.93],[x+dx,8.37,z+1.93],.05,iron)
  for (let i=0;i<20;i++) g.box([x,1.8+i*.33,z+1.93],[.66,.047,.066],cream)
  g.beveledBox([x,7.6,z],[4.25,.46,3.9],slate)
  g.post([x,7.8,z],[x,8.1,z],1.54,0x89522e)
  g.beveledBox([x-.78,8.8,z],[2.55,1.52,2.66],yellow)
  for (let j=0;j<7;j++) g.box([x-1.72+j*.19,8.83,z+1.345],[.099,.7,.05],iron)
  g.beveledBox([x+1.18,8.96,z+.56],[1.62,1.84,2.11],yellow)
  g.box([x+1.18,9.12,z+.56],[1.72,1.02,2.16],glass)
  for (const a of [-.77,0,.77]) g.box([x+1.18+a,9.1,z+1.65],[.076,1.1,.06],ink)
  g.box([x+1.17,9.78,z+.56],[2,.19,2.49],slate)
  // Tapered lattice jib rakes out over the west side, above the suspended freight.
  const trolley=x-9.6
  for(const side of [-1,1]){
    const d=z+side*.57
    const node=(i:number,top:number):Point=>[x-i*1.2,9.15+i*.93+top*(1.47-.12*i),d]
    for(let i=0;i<8;i++){
      for(const j of [0,1])g.post(node(i,j),node(i+1,j),.126,yellow)
      g.post(node(i,i%2),node(i+1,1-i%2),.069,yellow)
      if(!(i%2))g.post(node(i,0),node(i,1),.078,brass)
    }
    g.post([x+1.06,9.84,d],[x-.83,12.39,d],.12,yellow)
    g.post([x-.83,12.39,d],node(8,1),.042,iron)
    g.post([trolley,16.79,d-.12],[trolley,16.79,d+.12],.4,yellow)
  }
  g.beveledBox([trolley,16.66,z],[1.63,.56,1.78],ink)
  for (const u of [-.47,.47]) g.post([trolley+u,16.66,z+.87],[trolley+u,16.66,z+.99],.265,brass)
  const cables = new Geometry()
  for (const dx of [-.36,.36]) cables.box([dx,-4.58,0],[.059,9.16,.059],ink)
  const hoist = new Geometry()
  hoist.box([0,-4.23,0],[1.09,.59,.68],yellow)
  for (const dx of [-.32,0,.32]) hoist.box([dx,-4.23,.35],[.15,.6,.034],ink,[0,0,-.35])
  const path: Point[] = [[0,-4.5,0],[0,-4.86,0],[-.29,-5.08,0],[-.21,-5.39,0],[.15,-5.42,0],[.35,-5.16,0]]
  for (let i=1;i<path.length;i++) hoist.post(path[i-1],path[i],.092,iron)
  for(const a of [-.8,.8])for(const b of [-.8,.8])
    hoist.post([0,-5.36,0],[a,-6.65,b],.035,darkWood)
  crate(hoist,0,-8.35,0,1.7)
  const hook = hoist.build('Suspended travelling hook',true,.49)
  hook.position.y=-5
  const pulley=cables.build('Travelling hoist cables',true)
  pulley.add(hook)
  pulley.position.set(trolley,16.46,z)
  return pulley
}

export const display = projectDisplay

function yard(g:Geometry){
  freightBox(g,12.28,deck,-77.93,2.32,2.24,5.75,rust)
  freightBox(g,14.78,deck,-77.93,2.32,2.24,5.75,teal)
  freightBox(g,14.78,deck+2.32,-77.93,2.32,2.24,5.75,0x9da19c)
  freightBox(g,9.98,deck,-78.94,1.21,1.69,2.28,0xbbb7a4)
  for(const [x,z,n] of [[-16.34,-70,1],[-15,-70.4,1],[-8.25,-70,2],[-6.83,-70,1],
    [-7,-78,1],[-8.48,-78,2],[9.62,-83,1],[9.62,-84.5,1],[14,-87,2],[14,-88.47,1],
    [12.52,-87,1],[12.52,-88.47,2],[12.8,-98,1]]){
    for(let i=0;i<n;i++)crate(g,x+i*.05,deck+i*1.36,z,1.29)
  }
  for(const x of [8.95,10.83]){
    for(const d of [-.57,0,.57])g.box([x+d,1.58,-70.26],[.14,.16,1.66],wood)
    for(let j=0;j<7;j++)g.box([x,1.71,-70.95+j*.23],[1.68,.1,.2],timber[j%4])
    crate(g,x,1.8,-70.24,1.17)
  }
  for(const [x,z] of [[-16.52,-71.42],[-15.64,-71.7],[-16.56,-72.4],[-6.42,-76.58],[-5.55,-76.49],[9.27,-81.69]])barrel(g,x,z)
  for(const [x,z] of [[8.72,-76.27],[9.53,-76.12],[9.51,-89.61]])barrel(g,x,z,rust)
  // Two porters with parcels and a foreman at the pallets.
  for(const [x,z,carry] of [[-6.52,-73.93,1],[-5.65,-68.99,1],[9.19,-72.36,0]]){
    for(const s of [-1,1]){
      g.post([x+s*.11,2.29,z],[x+s*.16,1.62,z+s*.15],.095,ink)
      g.box([x+s*.16,1.57,z+s*.15+.06],[.21,.14,.33],rubber)
      g.post([x+s*.21,2.75,z],[x+s*.28,2.3,z+carry*.39],.083,0xa36946)
    }
    g.beveledBox([x,2.51,z],[.47,.61,.32],carry?0x365978:teal)
    g.post([x,2.78,z],[x,3.12,z],.169,0xad7247)
    g.post([x,3.05,z],[x,3.12,z],.251,brass)
    g.rock([x,3.14,z],[.206,.169,.21],0xfbbb31)
    if(carry)crate(g,x,2.16,z+.48,.49)
  }
}

function islandSign(){
  const g=new Geometry()
  for(const x of [-2.85,2.85]){
    g.post([x,-.45,0],[x,4.15,0],.16,wood)
    g.post([x,.68,-1],[x,3.47,0],.092,darkWood)
  }
  g.beveledBox([0,3.77,.17],[8.81,2.24,.32],wood)
  for(const y of [3.17,3.77,4.37])g.box([0,y,.36],[8.56,.58,.14],darkWood)
  board(g,'PROJECT ISLAND',0,3.78,.4,.55)
  for(const x of [-4.11,4.11])for(const y of [3.1,4.45])g.post([x,y,.41],[x,y,.51],.077,brass)
  const sign=g.build('Project Island beach sign',true)
  sign.position.set(15.85,0,-71.83)
  sign.rotation.y=.64
  return sign
}

function workboat(bounds:Boundaries,x:number,z:number,cargo:boolean){
  const g=new Geometry()
  const length=cargo?10.3:7.5, beam=cargo?3.2:2.44
  const stations=[[-.5,.66],[-.45,.94],[-.34,1],[.29,1],[.41,.83],[.48,.43],[.5,0]]
  const point=(i:number,side:number,h:number,r=1):Point=>
    [side*beam*.5*stations[i][1]*r,h,length*stations[i][0]]
  for(let i=1;i<stations.length;i++){
    g.face(wood,point(i-1,-1,.86),point(i-1,1,.86),point(i,1,.86),point(i,-1,.86))
    for(const s of [-1,1]){
      for(const [a,b,r,t,color] of [[-.65,.19,.66,.89,rust],[.19,1.18,.89,1,ink],[1.18,1.26,1,1,frame]]){
        g.face(color,point(i-1,s,a,r),point(i,s,a,r),point(i,s,b,t),point(i-1,s,b,t))
      }
      g.post(point(i-1,s,1.25),point(i,s,1.25),.069,iron)
    }
  }
  for(let j=-3;j<=3;j++)g.box([beam*j*.112,.871,0],[.021,.022,length*.795],darkWood)
  g.face(ink,point(0,-1,-.5,.77),point(0,1,-.5,.77),point(0,1,1.25),point(0,-1,1.25))
  for(let i=0;i<9;i++){
    const t=i/8
    bounds.circle(x,z+(length-beam*.78)*(t-.5),beam*(i===8?.34:i===0?.42:.51))
  }
  const cabin=cargo?-3.18:.9, w=beam*.72
  g.beveledBox([0,1.53,cabin],[w,1.42,1.97],wall)
  g.box([0,2.31,cabin],[w+.1,.92,1.91],cream)
  for(const s of [-1,1]){
    for(const k of [-1,0,1]){
      g.box([k*w*.31,2.42,cabin+s*.96],[w*.276,.49,.052],ink)
      g.box([s*(w/2+.057),2.42,cabin+k*.59],[.056,.49,.5],glass)
    }
    for(const k of [-.49,.49])g.post([s*w*.47,1.58,cabin+k],[s*w*.52,1.58,cabin+k],.155,iron)
    for(let i=-2;i<=2;i++)g.ring([s*beam*.486,.78,length*i*.155],[.314,.314,.61],rubber,[0,Math.PI/2,0])
    g.post([s*.46,.86,length*.31],[s*.46,1.29,length*.31],.088,iron)
  }
  g.beveledBox([0,2.88,cabin],[w+.37,.22,2.23],cream)
  g.post([0,2.98,cabin],[0,4.62,cabin],.054,iron)
  g.post([-.63,3.91,cabin],[.63,3.91,cabin],.043,cream)
  g.post([0,4.58,cabin],[0,4.76,cabin],.097,rust)
  g.post([-.47,2.96,cabin-.59],[-.47,3.48,cabin-.59],.136,slate)
  if(cargo){
    for(const v of [-1.24,.37])crate(g,0,.91,v,1.49)
    freightBox(g,0,.89,2.64,2.18,1.1,2.43,0xa0a39e)
  }else for(const u of [-.45,.45])crate(g,u,.91,-1.23,.78)
  const hull=g.build(cargo?'Quayside lighter':'Harbour tug',true)
  hull.position.set(x,0,z)
  return hull
}

export function projectPort(bounds:Boundaries) {
  const g = new Geometry()
  waterfront(g)
  yard(g)
  const hook = gantry(g)
  factory(g)
  const boats=[workboat(bounds,-13.65,-62.65,true),workboat(bounds,11.4,-62.7,false)]
  for(const [x,z,r] of [[-19.51,-64.2,1.63],[-17.91,-63.1,.58],[14.53,-68.42,.74],[17.3,-68.89,1.03],[19.42,-71.2,.79],[20.12,-74.66,.55]]){
    g.rock([x,.12,z],[r,r*1.28,r*.93],0x968779,[.17,x,.22])
    bounds.circle(x,z,r)
  }
  const fabric = new Geometry()
  fabric.face(rust,[0,0,0],[1.7,-.21,0],[1.34,-.52,0],[0,-.79,0])
  const flag = fabric.build('Dispatch pennant',true)
  flag.position.set(11.37,7.7,-93)
  g.post([11.37,4,-93],[11.37,7.73,-93],.046,ink)
  return {
    quay: g.build('Project Island exhibition quay',true,.68),
    details: [hook,flag,islandSign(),...boats],
    update(t:number,heightAt:(x:number,z:number)=>number) {
      for(const boat of boats){
        const {x,z}=boat.position
        boat.position.y=heightAt(x,z)*.75
        boat.rotation.x=Math.atan2(heightAt(x,z-3)-heightAt(x,z+3),6)*.52
        boat.rotation.z=.014*Math.sin(t*1.31+x)
      }
      hook.rotation.z = .056*Math.sin(t*.64)
      flag.rotation.y = -.42+.22*Math.sin(t*1.84)
    },
  }
}

