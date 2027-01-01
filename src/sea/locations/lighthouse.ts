import { Group, ShaderMaterial, CylinderGeometry, Mesh, MeshStandardMaterial } from 'three'
import { Geometry, randomSequence, type Point } from '../terrain/geometry'
import { rockCourses, rockMound } from '../terrain/geology'
import { lightCoast, lighthouseSource } from '../world/world'
import { glyphs } from './home/homeVillage'
import { PalmGrove, palm } from '../vegetation/tropical'
import type { WindUniform } from '../vegetation/foliage'
import { GroundCoverBuilder } from '../vegetation/groundCover'
import type { Boundaries } from '../navigation/collisions'

const clay=0xc24432, ivory=0xfff1d9, wood=0x774229, iron=0x343c42, brass=0xd99b4c, teal=0x196466
const stone=[0x978673,0xb9aa94,0x967e68,0xcab89a]
const cliff=[0x655e56,0x83796b,0x645f59,0x93816b,0x514f4f]
const tile=[0xc75036,0xb44628,0xdd6847,0xae3925]
const tau=Math.PI*2,ground=lightCoast.height

// Dimensions above the turf. The five painted courses share a continuous taper.
function beacon(g:Geometry) {
  const x=-3.32,z=-3.36
  const at=(a:number,r:number,y:number):Point=>[x+r*Math.cos(a),y,z+r*Math.sin(a)]
  function band(y:number,r:number,h:number,end:number,color:number){
    for(let i=0;i<12;i++){
      const a=i*tau/12,b=(i+1)*tau/12
      g.face(color,at(a,r,y),at(b,r,y),at(b,end,h),at(a,end,h))
    }
  }
  g.post([x,-.08,z],[x,1.07,z],2.61,stone[0])
  for(let j=0;j<3;j++)for(let i=0;i<24;i++){
    const a=(i+j*.5)*tau/24
    g.box(at(a,2.66,.164+j*.327),[.53,.317,.699],stone[(i+j)%4],[0,-a,0])
  }
  band(.9,2.94,1.13,2.76,stone[1])
  for(let i=0;i<5;i++){
    const r=2.76-i*.166,y=1.13+2.44*i
    band(y,r,y+2.44,r-.166,i%2?ivory:clay)
  }
  for(const [i,row] of [[-2,1],[-3,2],[-1,3],[-3,3],[2,1],[4,2],[6,3],[8,1]]){
    const a=(i+.5)*tau/12,y=2.35+row*2.44,r=(2.76-(row+.5)*.166)*Math.cos(Math.PI/12)
    const part=(v:number,h:number,d:number,b:number,w:number,c:number)=>
      g.box(at(a,r+v,y+h),[d,b,w],c,[0,-a,.068])
    part(.038,0,.22,1.42,.86,stone[1])
    part(.152,0,.064,1.08,.54,iron)
    part(.195,0,.048,.84,.37,0x263138)
    part(.1,-.67,.29,.12,.98,ivory)
  }
  band(13.33,1.93,13.56,2.63,iron)
  band(13.56,2.75,13.92,2.75,0x595654)
  band(13.92,2.75,13.95,1.61,stone[1])
  band(13.92,1.65,15.37,1.59,ivory)
  band(15.37,1.83,15.62,1.83,iron)
  band(15.62,1.83,15.65,0,stone[0])
  for(let i=0;i<12;i++){
    const a=i*tau/12,b=(i+1)*tau/12
    g.post(at(a,1.89,12.76),at(a,2.55,13.61),.109,iron)
    g.post(at(a,2.62,13.9),at(a,2.62,14.87),.064,iron)
    for(const h of [14.02,14.86])g.post(at(a,2.62,h),at(b,2.62,h),.061,iron)
    g.post(at(a,1.39,15.6),at(a,1.39,17.69),.059,iron)
    g.post(at(a,1.39,15.82),at(b,1.39,15.82),.048,iron)
  }
  band(17.64,1.42,17.73,1.67,iron)
  band(17.73,1.67,17.94,1.67,clay)
  band(17.94,1.67,18.69,.32,clay)
  band(18.69,.32,18.77,0,0x963325)
  g.rock([x,19,z],[.33,.36,.33],clay)
  g.post([x,18.71,z],[x,20.15,z],.035,iron)
  const glass=new Mesh(new CylinderGeometry(1.39,1.39,2.03,12,1,true),
    new MeshStandardMaterial({color:0xb5dce1,transparent:true,opacity:.16,roughness:.13,depthWrite:false}))
  glass.position.set(x,16.64,z)
  const lens=new Mesh(new CylinderGeometry(.32,.32,.86,16),
    new MeshStandardMaterial({color:0xffeba9,emissive:0xffc653,emissiveIntensity:.88}))
  lens.position.copy(glass.position)
  const ribs=new Geometry()
  for(let i=-3;i<=3;i++)ribs.ring([0,i*.117,0],[.43-i*i*.007,.43-i*i*.007,.4],0xffe6a3,[Math.PI/2,0,0])
  for(const k of [-1,1]){
    ribs.post([0,.47*k,0],[0,.58*k,0],.54,iron)
    ribs.post([0,.58*k,0],[0,k,0],.21,brass)
    ribs.post([0,-.53,k*.51],[0,.53,k*.51],.048,brass)
  }
  const beam=new Mesh(new CylinderGeometry(4,.52,33,32,1,true).rotateZ(-Math.PI/2),
    new ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying float range; varying float distanceToEye;
        void main(){range=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);
        distanceToEye=length(p.xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying float range; varying float distanceToEye;
        void main(){float a=.085*pow(1.-range,2.)*smoothstep(2.,9.,distanceToEye);
        gl_FragColor=vec4(1.,.86,.49,a);}`
    }))
  // Light passes through the follow camera. Only the solid tower blocks it.
  beam.userData.ignoreCamera = true
  beam.raycast = () => {}
  beam.position.set(17,0,0)
  lens.add(beam)
  lens.add(ribs.build('Rotating optic',false,.32))
  return {lens,glass}
}

function keeper(g:Geometry){
  const x=2.43,z=-2.12
  for(let j=0;j<14;j++)g.box([x,.035,z+(j-6.5)*.314],[5.77,.071,.308],j%2?0x96683f:0x855534)
  // Hollow walls leave the signal desk and its camera inside the cottage.
  for(const s of [-1,1]){
    g.box([x+s*2.96,1.79,z],[.22,3.58,4.67],ivory)
    g.box([x,1.79,z+s*2.28],[5.91,3.58,.21],ivory)
    for(const k of [-1,1]){
      for(let j=0;j<8;j++){
        g.box([x+s*2.94,.22+.425*j,z+k*2.23],[j%2?.43:.58,.394,j%2?.58:.43],stone[(j+1)%4])
      }
    }
    g.face(ivory,[x+s*3.06,3.56,z-2.43],[x+s*3.06,3.56,z+2.43],[x+s*3.06,5.46,z])
    const run=2.76,rise=2.06,angle=Math.atan2(rise,run),span=Math.hypot(run,rise)
    g.box([x,4.39,z+s*run/2],[6.71,.16,span],wood,[s*angle,0,0])
    for(let i=0;i<11;i++)for(let j=0;j<6;j++){
      const t=(j+.5)/6
      g.box([x+(i-5)*.61,5.53-rise*t,z+s*run*t],[.602,.135,span/6+.043],
        tile[(i*7+j+j*i)%4],[s*angle,0,0])
    }
    for(const k of [-1,1])g.post([x+k*3.36,5.55,z],[x+k*3.36,3.46,z+s*run],.079,clay)
  }
  for(let j=0;j<14;j++)g.post([x-3.37+j*.48,5.57,z],[x-2.9+j*.48,5.57,z],.135,tile[j%4])
  for(let j=0;j<6;j++)g.box([x+1.31,4.92+j*.285,z+.57],[.76,.28,.78],stone[(j+1)%4])
  g.box([x+1.31,6.53,z+.57],[.99,.18,.99],stone[1])
  g.box([x+1.31,6.63,z+.57],[.57,.031,.57],iron)
  const front=z-2.42
  g.box([x-1.19,1.36,front],[1.62,2.74,.28],stone[1])
  for(let j=-3;j<=3;j++)g.box([x-1.19+j*.19,1.23,front-.154],[.177,2.42,.13],j%2?wood:0x986136)
  g.post([x-1.57,1.17,front-.2],[x-1.57,1.17,front-.31],.068,brass)
  for(let j=0;j<2;j++)g.box([x-1.19,.085+j*.15,front-.53+j*.18],[1.86,.17,.87-j*.31],stone[1])
  for(const [u,v,h,a,w] of [[x+1.26,front,1.91,Math.PI,1.24],[x+3.11,z,1.91,Math.PI/2,1.22],[x+3.11,z,4.16,Math.PI/2,.62]]){
    const part=(dx:number,dy:number,d:number,width:number,height:number,depth:number,tint:number)=>
      g.box([u+Math.cos(a)*dx+Math.sin(a)*d,h+dy,v+Math.cos(a)*d-Math.sin(a)*dx],[width,height,depth],tint,[0,a,0])
    part(0,0,0,w+.28,w+.42,.19,stone[0])
    part(0,0,.11,w,w+.12,.075,0x32454f)
    for(const j of [-1,0,1])part(j*w*.44,0,.17,.064,w+.12,.068,wood)
    part(0,0,.18,w,.062,.067,wood)
    part(0,-w*.5-.14,.12,w+.39,.14,.37,stone[1])
  }
  for(let i=0;i<9;i++)g.box([x+3.087,.81+i*.31,z+1.52*Math.sin(i*4.21)],[.076,.19,.39],stone[i%4])
  for(const [u,v] of [[4.85,-5.04],[4.12,-5.14],[5.96,-3.38],[6.11,-2.62]]){
    g.box([u,.34,v],[.66,.68,.63],0xa97446)
    for(const s of [-1,1]){
      g.box([u+s*.285,.34,v-.327],[.061,.68,.066],wood)
      g.box([u+.34,.34,v+s*.266],[.055,.68,.057],wood)
    }
    g.post([u+.35,.05,v-.26],[u+.35,.61,v+.26],.033,wood)
    g.post([u-.29,.06,v-.35],[u+.29,.61,v-.35],.036,wood)
  }
  // Two lean-tos behind the gable, one with a dark, open doorway.
  for(const [u,v,h] of [[3.51,4.01,2.45],[.62,4.32,2.91]]){
    g.box([u,h*.5,v],[2.5,h,1.97],0x513622)
    for(let i=-4;i<=4;i++){
      g.box([u+i*.273,h/2,v-1],[.264,h,.09],i%2?0x92663f:0xa27950)
      g.box([u+1.27,h/2,v+i*.22],[.09,h,.214],i%2?0x86532d:wood)
      g.box([u+i*.316,h+.14,v],[.308,.16,2.57],i%2?0x615849:0x746b59,[-.13,0,0])
    }
    if(u>2){
      g.box([u,.93,v-1.07],[1.23,1.86,.066],0x32271f)
      g.box([u-.87,.93,v-1.54],[.82,1.85,.08],wood,[0,-1,0])
    }
  }
}

function nameplate(){
  const g=new Geometry()
  for(const s of [-1,1]){
    g.box([s*2.08,1.52,0],[.254,3.92,.26],wood)
    g.box([s*2.08,3.47,0],[.27,.06,.28],0xc69159)
  }
  for(let j=0;j<3;j++)g.beveledBox([0,1.72+j*.56,.19],[5.81,.554,.21],j===1?0x845735:0x965f36)
  for(const u of [-2.26,2.26])for(const y of [1.69,2.86])g.post([u,y,.28],[u,y,.34],.053,iron)
  const letters:Record<string,number[][]>={...glyphs,L:[[0,1,0,0,.7,0]],I:[[.35,0,.35,1]],
    G:[[.7,.81,.51,1,.2,1,0,.8,0,.18,.18,0,.7,0,.7,.47,.37,.47]],
    O:[[0,.2,0,.8,.2,1,.5,1,.7,.8,.7,.2,.5,0,.2,0,0,.2]],
    S:[[.7,.82,.53,1,.16,1,0,.82,0,.61,.7,.38,.7,.18,.54,0,.16,0,0,.16]]}
  const text='LIGHTHOUSE'
  for(let i=0;i<text.length;i++)for(const line of letters[text[i]]){
    const p=(k:number):Point=>[(i-4.85+line[k])*.512,2.28+(line[k+1]-.5)*.71,.331]
    for(let j=2;j<line.length;j+=2)g.post(p(j-2),p(j),.044,ivory)
  }
  const sign=g.build('Lighthouse rock sign',true)
  sign.position.set(-59,1.58,33.2)
  sign.rotation.y=2.13
  return sign
}
const polar=(a:number,r:number,y:number):Point=>[r*Math.cos(a),y,r*Math.sin(a)]
const stepRadius=(t:number)=>12.47-2.41*t*t
const rise=(t:number)=>1.37+(ground-1.37)*(.63*t+.37*t*t)

function headland(g:Geometry,rand:()=>number){
  const rim=lightCoast.outline.map(([u,v],i)=>{
    const a=i*tau/72, d=Math.hypot(u-lightCoast.x,v-lightCoast.z)
    const t=(72-i)%72/14, path=t<=1
    const r=path?stepRadius(t):11.27+.42*Math.sin(a*7)+.26*Math.cos(a*3)
    const y=path?rise(t)-.2:ground
    const fissure=.21*Math.sin(a*19)+.18*Math.cos(a*11)+.12*Math.sin(a*27)
    const bend=.24*Math.sin(a*6)+.16*Math.cos(a*11)
    const lower=Math.min(d-.26,r+1.43)
    const wall:Point[]=[polar(a,d+.44,-1.3),[u-lightCoast.x,.054,v-lightCoast.z]]
    if(path){
      for(const [radius,height] of [[lower,y*.55],[r+1.02,y*.74],[r+.84,y-.05],
        [r+.28,y-.03],[r-.16,y-.012],[r-.72,y]])wall.push(polar(a,radius,height))
    }else{
      for(const [radius,height] of [[lower,1.76+bend],[r+1.22+fissure,2.85+bend],
        [r+1.04+fissure,3.15+bend],[r+.85+fissure,4.74+bend],
        [r+.91+fissure,4.91+bend],[r-.72,y]])wall.push(polar(a,radius,height))
    }
    return {wall,inner:polar(a,Math.min(10.31,r-1.21),ground)}
  })
  rockCourses(g,rim.map(({wall})=>wall),[0x514d49,0x56524e,0x655e56,0x736a60,0x605852,0x756b60,0x8a7867,0x8d8e59])
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length]
    g.face(i>0&&i<58?0x8fa34a:cliff[1],a.wall[7],a.inner,b.inner,b.wall[7])
    g.face(0x8ba04a,a.inner,b.inner,[0,ground,0])
    if(i>3&&i<56&&i%2===0){
      const h=1.23+rand()*2.73
      g.rock(polar(i*tau/72,12.83,h*.43),[1.55+rand(),h,1.24+rand()],cliff[i%5],[.14,i,.09])
    }
  }
  // A second, higher outcrop shelters the store sheds.
  for(const [x,z,h,w] of [[-4.88,6.31,6.17,3.41],[-6.85,4.33,3.42,2.26],
    [-1.97,7.62,3.66,2.39],[-3.16,5.27,3.84,1.94],[-.46,8.47,2.61,1.81]]){
    rockMound(g,[x,ground-.18,z],[w,h*.93,w*.83],x,
      [0x686358,0x7a7263,0x756d60,0x8a7e6c,0x857867,0x978973,0x9e9079,0x9e9079])
  }
}

function stair(g:Geometry){
  // A level apron joins the last planks before the path bends away from the pier.
  g.box([12.37,1.06,0],[2.17,.66,2.18],stone[0])
  for(let j=0;j<4;j++)g.box([12.37,1.403,.78-j*.52],[2.17,.071,.503],stone[j])
  const n=34
  const p=(t:number,offset:number,y:number)=>polar(-t*14*tau/72,stepRadius(t)+offset,y)
  for(let j=0;j<n;j++){
    const a=j/n,b=(j+1)/n,y=rise(b),lo=rise(a)-.03
    const tint=stone[(j+1)%4]
    g.face(tint,p(a,-1,y),p(a,1,y),p(b,1,y),p(b,-1,y))
    g.face(0x786954,p(a,-1,lo),p(a,1,lo),p(a,1,y),p(a,-1,y))
    for(const s of [-1,1]){
      g.face(stone[j%4],p(a,s,.29),p(b,s,.29),p(b,s,y),p(a,s,y))
      if(s===1&&j<3)continue
      const h=y+(s===1?.41:.16)
      for(const r of [.92,1.21])g.face(stone[(j+2)%4],p(a,s*r,y-.24),p(b,s*r,y-.24),p(b,s*r,h),p(a,s*r,h))
      g.face(stone[1],p(a,s*.92,h),p(a,s*1.21,h),p(b,s*1.21,h),p(b,s*.92,h))
      g.face(stone[2],p(a,s*.92,y-.24),p(a,s*1.21,y-.24),p(a,s*1.21,h),p(a,s*.92,h))
    }
  }
  const [u,y,v]=p(24/n,0,rise(24/n))
  for(const s of [-1,1]){
    g.post([u+s*.13,y,v+s*.09],[u+s*.08,y+.81,v],.094,iron)
    g.post([u+s*.23,y+1.26,v],[u+s*.29,y+.86,v-.12],.083,0xab6e40)
  }
  g.beveledBox([u,y+1.08,v],[.45,.59,.34],0x31536a)
  g.post([u,y+1.36,v],[u,y+1.66,v],.154,0xb67f4a)
  g.post([u,y+1.64,v],[u,y+1.76,v],.207,0x384852)
  const [west,north,east,south]=lighthouseSource.boundaries.piers[0]
  const a=west-lightCoast.x,b=east-lightCoast.x
  for(let i=0;i<21;i++){
    const x=a+(b-a)*(i+.5)/21
    g.box([x,1.27,0],[(b-a)/21-.014,.2,south-north],[0xb27b4c,0x986139,0xa46f45][i%3])
    for(const s of [-1,1])g.post([x,1.364,s*.76],[x,1.389,s*.76],.029,iron)
  }
  for(const s of [-1,1]){
    g.box([(a+b)/2,1.034,s*.91],[b-a,.31,.26],wood)
    for(let i=0;i<=3;i++){
      const x=a+.13+i*(b-a-.26)/3
      g.post([x,-1.02,s*1.04],[x,1.93,s*1.04],.148,wood)
      for(const h of [1.55,1.61])g.ring([x,h,s*1.04],[.154,.154,.16],0xc39c6a,[Math.PI/2,0,0])
    }
  }
}

function garden(g:Geometry,wind:WindUniform,low:boolean,random:()=>number){
  const palms=new PalmGrove(wind),cover=new GroundCoverBuilder(low)
  for(const [x,z,h,a] of [[-7.92,1.52,4.26,.3],[-8.1,-4.59,4.73,-1.12],[-5.48,-7.38,4.41,.9],
    [5.61,6.78,4.64,-1.72],[7.84,4.73,3.69,.87]])palm(palms,[x,ground,z],h,a,.73)
  for(const [x,z,h] of [[12.06,2.79,3.26],[12.47,2.13,2.15]]){
    g.rock([x,1.27,z],[1.47,1.36,1.22],cliff[2])
    palm(palms,[x,2.37,z],h,.38,1.04)
  }
  const path=[[3.44,-9.42],[2.58,-8.21],[1.25,-7.15],[1.22,-5.18]]
  for(let i=0;i<path.length-1;i++){
    const [x,z]=path[i],[u,v]=path[i+1]
    for(let j=0;j<4;j++){
      const t=j/4
      g.rock([x+(u-x)*t,ground+.024,z+(v-z)*t],[.92,.082,.68],0xc89e6a,[0,i,.01])
      for(const s of [-1,1])g.rock([x+(u-x)*t+s*.32,ground+.096,z+(v-z)*t],[.38,.064,.264],stone[(j+i)%4],[0,j*.45,0])
    }
  }
  // The exposed perimeter has open rails. A close-boarded windbreak shelters the tool yard.
  const rail=(a:number,r:number,y:number)=>polar(a,r,ground+y)
  for(let i=0;i<44;i++){
    const a=-1.02+i*.133,b=a+.133
    const r=9.21+.29*Math.sin(a*3)
    const next=9.21+.29*Math.sin(b*3)
    g.post(rail(a,r,0),rail(a,r,1.2),.094,wood)
    for(const h of [.37,.92])g.post(rail(a,r,h),rail(b,next,h),.073,wood)
    if(a>-.31&&a<1.65)for(let j=0;j<6;j++){
      const t=(j+.5)/6,d=a+t*.133
      g.box(rail(d,r+(next-r)*t,.59),[.087,1.13+random()*.34,.18],j%2?0x865737:0x98643e,[0,-d,0])
    }
  }
  g.post(rail(4.832,9.21+.29*Math.sin(4.832*3),0),rail(4.832,9.21+.29*Math.sin(4.832*3),1.2),.094,wood)
  for(let i=0;i<66;i++){
    const a=random()*tau
    if(a>4.76&&a<5.38)continue
    const [x,,z]=polar(a,8.1+random()*1.57,0)
    cover.grass.clump([x,ground-.029,z],.86+random()*.59,random,2)
    if(i%5===0)cover.fern([x,ground-.04,z],.82,random)
    if(i%4===0)cover.bush([x,ground-.12,z],1.14,i%4,random)
  }
  for(const [x,z,r] of [[-1.33,-9.14,1.14],[-2.75,-8.57,1.22],[7.99,4.17,.94],[9.49,1.86,.8],[-8.58,-1.42,1.12]]){
    for(let j=0;j<5;j++)g.rock([x+.64*Math.cos(j*2.4),ground+.37,z+.59*Math.sin(j*2.4)],
      [r*.69,r*.61,r*.72],[0x739339,0x93af43,0x577634][j%3],[.19,j,.08])
  }
  for(const [x,z] of [[13.55,-13.76],[18.49,-12.72],[16.75,-14.27]])cover.grass.clump([x,1.49,z],1.02,random,2)
  return [palms.build('Lighthouse palms',true),cover.build('Lighthouse ground cover',wind,true)]
}

// Separate the outlying rocks so their shapes also register in the water and collision masks.
function breakers(bounds:Pick<Boundaries,'outline'>,random:()=>number){
  const rocks=new Geometry(bounds),foam=new Group()
  const jets:Group[]=[]
  for(const [u,v,r,h] of [[13.13,9.04,1.88,3.83],[14.55,8.41,1.31,2.43],[9.89,13.65,1.06,1.77],
    [4.15,18.19,1.58,1.52],[-13.88,-12.14,1.26,.94],[-6.55,-14.83,1.95,3.69],
    [-4.67,-15.42,1.26,2.48],[-1.24,-18.39,.88,.74],[3.22,-16.98,1.33,1.33],
    [13.28,-14.31,1.16,1.42],[18.91,-12.13,1.07,1.09],[16.88,-15.38,.79,.74]]){
    const x=lightCoast.x+u,z=lightCoast.z+v
    rocks.rock([x,.21,z],[r,h,r*.89],cliff[Math.floor(random()*5)],[.16,u,-.11])
    const spray=new Geometry()
    for(let j=0;j<31;j++){
      const a=random()*tau,rad=r*(.76+.37*random()),dx=Math.cos(a)*rad,dz=Math.sin(a)*rad
      const size=.071+random()*.22
      spray.rock([dx,.073,dz],[size,.079,size*.75],0xe8fff9)
      if(j%2===0)spray.rock([dx*1.1,.18+random()**2*1.12,dz*1.1],[.043,.095,.05],0xe6fffa)
    }
    const jet=spray.build('Reef spray',false)
    jet.position.set(x,0,z)
    jets.push(jet)
    foam.add(jet)
  }
  const skerries=rocks.build('Lighthouse skerries',true)
  foam.name='Breaking surf'
  foam.traverse(child=>{child.userData.ignoreCamera=true;child.raycast=()=>{}})
  return {skerries,foam,update(t:number){
    jets.forEach((jet,i)=>{
      const phase=t*1.64+i*2.3
      const surge=Math.max(0,Math.sin(phase))**3
      jet.scale.set(1-.082*Math.cos(phase),.12+surge,1-.082*Math.cos(phase))
      jet.position.y=.034+.081*Math.sin(phase-.57)
    })
  }}
}

export function lighthouse(bounds:Pick<Boundaries,'outline'|'shore'>,wind:WindUniform={value:0},low=false){
  const random=randomSequence(2601)
  const {x,z,outline}=lightCoast
  bounds.shore(outline.map(([u,v]):Point=>[u,.055,v]))
  const land=new Geometry(),buildings=new Geometry()
  headland(land,random)
  stair(land)
  keeper(buildings)
  const {lens,glass}=beacon(buildings)
  const planting=garden(land,wind,low,random)
  const point=land.build('Basalt cliffs and stair',true)
  point.position.set(x,0,z)
  point.add(...planting)
  const stationHouse=buildings.build('Keeper cottage and striped tower',true)
  stationHouse.position.set(x,ground,z)
  stationHouse.add(lens,glass)
  const surf=breakers(bounds,random)
  const island=new Group()
  island.name='Light station'
  island.add(point,stationHouse,nameplate(),surf.skerries,surf.foam)
  // The existing interactive receiver faces the seaward wall, inside the cottage.
  const station=new Geometry()
  for(const u of [-2.52,2.52])for(const v of [-1,.03]){
    station.post([u,1.28,v],[u,4.26,v],.116,wood)
    station.post([u,3.42,v],[u*.72,4.19,v],.085,wood)
    station.post([u,1.36,v],[u,1.64,v],.149,iron)
  }
  for(let i=0;i<22;i++)station.box([(i-10.5)*.225,2.78,-.25],[.215,2.78,.16],i%3?wood:0x874f34)
  station.box([0,4.14,-.23],[5.67,.24,2.23],wood)
  for(let i=-6;i<=6;i++)station.box([i*.43,1.76,.11],[.42,.1,1.47],i%2?wood:0x955631)
  station.box([0,4.35,-.17],[5.74,.17,.48],brass)
  for(const u of [-1.72,-.87,0,.87,1.72]){
    station.box([u,4.87,-.34],[.8,.83,.11],0x496f73)
    station.box([u,4.84,-.26],[.82,.045,.06],brass)
    station.box([u,4.87,-.26],[.041,.87,.06],brass)
  }
  station.beveledBox([0,1.91,.12],[6.1,.22,.98],wood)
  // Brass escutcheons, receiver coils and a tuning scale between the radios.
  station.beveledBox([0,2.19,.2],[1.47,.31,.51],brass)
  station.box([0,2.2,.46],[1.32,.21,.02],iron)
  for(let i=-12;i<=12;i++)station.box([i*.05,2.2,.478],[.018,i%4?.074:.15,.014],i===2?clay:ivory)
  for(const k of [-1,1]){
    for(let j=0;j<3;j++){
      station.ring([k*2.18,3.28+j*.15,.27],[.123,.123,.11],iron,[Math.PI/2,0,0])
      station.box([k*2.52,1.95+j*.74,.55],[.27,.083,.27],brass)
    }
    for(let j=0;j<8;j++)station.ring([k*(.78+.032*j),2.19,.32],[.082,.082,.115],iron,[0,Math.PI/2,0])
    station.box([k*1.57,2.19,.26],[1.05,.34,.45],brass)
    station.post([k*2.18,3.46,.27],[k*2.18,4.13,.27],.043,iron)
    station.post([k*2.18,3.25,.27],[k*2.18,3.59,.27],.119,0xffc267)
    station.post([k*2.18,3.59,.27],[k*2.18,3.68,.27],.173,iron)
    station.box([k*1.57,2.19,.26],[1,.31,.49],iron)
    for(let i=0;i<5;i++)station.post([k*1.57-.34+i*.17,2.2,.51],[k*1.57-.34+i*.17,2.2,.55],.052,i%2?brass:ivory)
  }
  // Receiver housing, decorative microphone and empty document tray.
  station.beveledBox([0,3,-.099],[4.14,1.99,.18],teal)
  for(const x of [-2.57,2.57])station.box([x,1.95,.27],[.5,.14,.7],wood)
  station.post([-2.52,2,.26],[-2.52,2.59,.26],.049,brass)
  station.beveledBox([-2.52,2.79,.26],[.38,.58,.29],brass)
  for(let j=0;j<6;j++)station.box([-2.52,2.62+.067*j,.41],[.28,.026,.02],iron)
  station.box([2.58,2.1,.27],[.76,.15,.68],wood)
  for(const x of [2.23,2.93])station.box([x,2.22,.27],[.07,.21,.68],brass)
  const office=station.build('Coastal radio office',true)
  office.rotation.y=Math.PI
  office.scale.setScalar(.71)
  office.position.set(lighthouseSource.focus.x,ground-.85,lighthouseSource.focus.z)
  const needle=new Mesh(new CylinderGeometry(.012,.014,.18,6),new MeshStandardMaterial({color:clay}))
  needle.position.set(0,2.2,.506)
  const lamp=new Mesh(new CylinderGeometry(.055,.055,.08,12).rotateX(Math.PI/2),new MeshStandardMaterial({color:brass,emissive:0xff9226}))
  lamp.position.set(.69,2.2,.511)
  office.add(needle,lamp)
  island.add(office)
  return {island,office,point,update(time:number){
    lens.rotation.y=time*.54
    lens.material.emissiveIntensity=.91+.22*Math.cos(time*.54)
    needle.position.x=.37*Math.sin(time*1.27)
    lamp.material.emissiveIntensity=1.4+.48*Math.sin(time*2.2)
    surf.update(time)
  }}
}
