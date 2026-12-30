import { Group, Mesh, MeshStandardMaterial, BoxGeometry } from 'three'
import { scaleAt, Geometry, randomSequence, type Point } from './geometry'
import { addRockCluster, coastalRockPalette } from './rockKit'
import { TreeGroveBuilder } from './treeKit'
import type { WindUniform } from './foliage'
import { GroundCoverBuilder } from './groundCover'
import { authorityCoast, authoritySource } from './world'
import type { Boundaries } from './collisions'

const cream=0xffe4bd, trim=0xffefd3, teal=0x23555a, bronze=0xbe8b48, timber=0x785032
const iron=0x22393e, tile=0xb7472b
const rocks=[0xc3d8db,0xbddce2,0x95beca,0xc4dede]

function roof(g:Geometry,x:number,y:number,z:number,width:number,depth:number,rise:number) {
  for(const side of [-1,1]) {
    const edge=z+side*depth/2
    g.face(cream,[x-width*.43,y,edge],[x-width*.43,y,z],[x-width*.43,y+rise,z])
    g.face(cream,[x+width*.43,y,edge],[x+width*.43,y,z],[x+width*.43,y+rise,z])
    g.face(tile,[x-width/2,y,edge],[x+width/2,y,edge],[x+width/2,y+rise,z],[x-width/2,y+rise,z])
    for(let i=0;i<Math.ceil(width/.22);i++){
      const u=x-width/2+.11+i*.22
      g.post([u,y+.04,edge],[u,y+rise+.04,z],.123,[tile,0xcc5d36,0xa7412a][i%3])
    }
    g.post([x-width/2,y,edge],[x+width/2,y,edge],.124,timber)
  }
  g.post([x-width*.51,y+rise+.13,z],[x+width*.51,y+rise+.13,z],.16,tile)
}

// Build the dark recess and its raised stone arch on the west wall.
function arch(g:Geometry,x:number,y:number,z:number,w:number,h:number) {
  const r=w/2
  g.box([x,y+h/2,z],[.11,h,w],iron)
  g.box([x-.1,y+h/2,z],[.1,h*.85,w*.68],teal)
  for(const side of [-1,1]) {
    g.box([x-.12,y+h/2,z+side*(r+.09)],[.22,h+.06,.18],trim)
    g.box([x-.16,y+.67*h,z+side*r*.42],[.05,h*.7,.045],bronze)
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/12,b=(i+1)*Math.PI/12
    const p=(t:number,d:number):Point=>[x-.09,y+h+d*Math.sin(t),z+d*Math.cos(t)]
    g.face(iron,[x-.085,y+h,z],p(a,r),p(b,r))
    g.face(i===5||i===6?bronze:trim,p(a,r),p(b,r),p(b,r+.19),p(a,r+.19))
  }
  g.box([x-.19,y-.055,z],[.38,.12,w+.31],trim)
}

export function dialTime(local:Date){
  return (local.getHours()%12)*60+local.getMinutes()+local.getSeconds()/60
}

export function portAuthority(bounds: Pick<Boundaries, 'outline' | 'shore'>, wind: WindUniform = { value: 0 }, low = false) {
  const g=new Geometry(bounds)
  const grove=new TreeGroveBuilder(low)
  const cover=new GroundCoverBuilder(low)
  const {x,z,outline,height}=authorityCoast
  const random=randomSequence(28135)
  const shore=outline.map(([u,v]):Point=>[u,.045,v])
  bounds.shore(shore)
  const profiles=[[1.05,-.88],[1,.045],[.972,.25],[.914,.51],[.875,1.62],[.815,2.22],[.778,height]]
  const rings=profiles.map(([r,y],j)=>shore.map(([u,,v]):Point=>[
    x+(u-x)*r, y+(j>2&&j<6?random()*.17:0),z+(v-z)*r,
  ]))
  for(let i=0;i<shore.length;i++){
    const next=(i+1)%shore.length
    const colours=[0xf0d8ab,0xffefb4,0xfff4c8,0xb9d5d7,0xcfe5db,0x48a45a]
    for(let j=0;j<profiles.length-1;j++)
      g.face(colours[j],rings[j][i],rings[j][next],rings[j+1][next],rings[j+1][i])
    g.face(0x48a45a,rings[6][i],rings[6][next],[x,height,z])
    const [u,,v]=shore[i]
    if(i%4===0 && (u>87||Math.abs(v-z)>5.4)){
      const r=.42+random()*.68
      addRockCluster(g,u+(x-u)*.06,.20,v+(z-v)*.06,r,random,coastalRockPalette)
    }
    if(i%2===0 && (u>83||Math.abs(v-z)>5.6)){
      const [gx,gy,gz]=rings[6][i]
      cover.grass.clump([gx,gy-.02,gz],.8+random()*.4,random,low?1:2)
      if(random()<.3)cover.fern([gx+(x-gx)*.05,gy-.02,gz+(z-gz)*.05],.72+random()*.3,random)
      if(random()<.25)cover.flower([gx+(x-gx)*.08,gy-.01,gz+(z-gz)*.08],.9,random)
    }
  }

  // Battered retaining wall and paved waterfront terrace.
  g.box([78.8,1.16,35],[2.83,2.55,10.1],rocks[0])
  for(let j=0;j<4;j++)for(let i=0;i<17;i++) {
    const v=30.18+i*.58+(j%2?.17:0)
    g.box([77.43+j*.055,.33+j*.57,v],[.33,.53,.56],rocks[Math.floor(random()*4)])
  }
  g.box([79.25,2.47,35],[3.82,.2,10.35],0xc9a981)
  for(let i=0;i<12;i++)for(let j=0;j<4;j++)
    g.box([77.73+j*.86,2.581,30.43+i*.817],[.835,.048,.79],i%2?0xdbba91:0xc7aa86)
  for(let i=0;i<6;i++) {
    const u=76.34+i*.31, h=1.41+i*.2
    g.box([u,h-.12,35],[.34,.25,2.54],trim)
  }
  for(const side of [-1,1]) {
    for(let i=0;i<7;i++) {
      const v=35+side*(1.69+.53*i)
      g.post([77.51,2.62,v],[77.51,3.52,v],.049,teal)
      g.rock([77.51,3.55,v],[.082,.081,.082],bronze)
      if(i)for(const h of [2.98,3.42]) g.post([77.51,h,v],[77.51,h,v-side*.53],.041,iron)
    }
    const u=81.1,v=35+side*4.55
    g.post([u,2.56,v],[u,4.29,v],.078,iron)
    g.box([u,4.31,v],[.29,.44,.29],0xffc579)
    g.box([u,4.57,v],[.4,.12,.4],teal)
    g.box([u+.71,2.97,v],[.93,.18,1.42],timber)
    for(const k of [-1,1])g.box([u+.71,2.77,v+k*.52],[.79,.43,.15],iron)
  }

  const civic=new Geometry()
  for(const u of [77,93]){
    const z=u===77?27:33
    civic.box([u,1.26,z],[6.5,3.4,6.7],rocks[1])
    civic.box([u,5.18,z],[6.4,4.6,6.6],cream)
    roof(civic,u,7.48,z,7.21,7.51,1.61)
    for(const h of [3,5.27,7.42])civic.box([u,h,z],[6.78,.19,6.92],trim)
    for(const h of [4.1,6.33])for(let i=-1;i<=1;i++){
      civic.box([u+1.98*i,h,z+3.33],[1.21,1.68,.18],trim)
      civic.box([u+1.98*i,h,z+3.42],[.91,1.4,.16],teal)
      civic.box([u+1.98*i,h,z+3.52],[.09,1.4,.09],cream)
    }
  }
  // Two-storey harbour office with a shaded arcaded veranda.
  civic.beveledBox([85.72,2.7,35],[9.71,.63,10.8],rocks[1])
  civic.beveledBox([85.5,5.99,35],[7.1,6.02,9.16],cream)
  civic.box([81.5,3.02,35],[2.1,.25,9.84],trim)
  civic.box([81.5,5.91,35],[2.26,.28,9.84],trim)
  for(const y of [5.93,8.98]) {
    civic.box([85.4,y,35],[7.67,.24,9.81],trim)
    civic.box([85.4,y-.22,35],[7.38,.13,9.58],timber)
  }
  roof(civic,84.79,9.11,35,9.61,10.31,1.67)
  for(const y of [3.16,6.14])for(const v of [31.28,33.75,36.25,38.72]){
    arch(civic,81.93,y,v,1.42,1.79)
    civic.box([81.77,y+.79,v-.93],[.17,1.59,.32],teal)
    civic.box([81.77,y+.79,v+.93],[.17,1.59,.32],teal)
  }
  for(const v of [30.2,32.63,35,37.37,39.8]){
    for(const h of [3.13,6.08]) {
      civic.box([80.5,h+.17,v],[.44,.33,.46],trim)
      civic.post([80.5,h+.26,v],[80.5,h+2.6,v],.139,cream)
      civic.ring([80.5,h+2.5,v],[.16,.16,.13],bronze,[Math.PI/2,0,0])
      civic.box([80.5,h+2.63,v],[.46,.21,.46],trim)
    }
  }
  for(const v of [30.14,39.86])for(let i=0;i<4;i++) {
    const u=82.71+i*1.55
    civic.box([u,7.57,v],[1.14,1.64,.16],trim)
    civic.box([u,7.57,v+Math.sign(v-35)*.08],[.78,1.27,.13],teal)
  }
  // Square clock tower with stepped cornices and a slate bell roof.
  civic.beveledBox([86.8,11.59,34.15],[3.83,5.42,3.83],cream)
  for(const h of [10.75,14.17,14.49])civic.box([86.8,h,34.15],[4.15,.24,4.15],trim)
  for(const u of [-1,1])for(const v of [-1,1])
    civic.box([86.8+u*1.74,12.67,34.15+v*1.74],[.285,3.44,.285],trim)
  for(const side of [-1,1]) {
    const a:Point=[86.8+side*2.22,14.64,31.93],b:Point=[86.8+side*2.22,14.64,36.37]
    civic.face(0x394958,a,b,[86.8,19.02,34.15])
    civic.face(0x394958,[84.58,14.64,34.15+side*2.22],[89.02,14.64,34.15+side*2.22],[86.8,19.02,34.15])
    for(let row=0;row<9;row++) {
      const t=row/9, span=2.22*(1-t)
      civic.post([86.8+side*span,14.69+4.38*t,34.15-span],[86.8+side*span,14.69+4.38*t,34.15+span],.083,0x394958)
      civic.post([86.8-span,14.69+4.38*t,34.15+side*span],[86.8+span,14.69+4.38*t,34.15+side*span],.083,0x394958)
    }
  }
  civic.post([86.8,18.99,34.15],[86.8,19.75,34.15],.062,bronze)
  civic.rock([86.8,19.35,34.15],[.16,.21,.16],bronze)

  const treeTypes = ['tall', 'young', 'wide', 'tall'] as const
  for(const [idx,[u,v,h]] of ([[82,29,5.4],[81.9,41,4.8],[90,29.5,5.3],[90,40.5,6.2]] as const).entries())
    grove.add(u, 2.40, v, h, treeTypes[idx % treeTypes.length], 2800 + idx * 67, idx)
  for(const [idx,[u,v]] of ([[80.66,32.34],[80.66,37.66],[83,29.04],[83,40.96],[90.5,38.4]] as const).entries()){
    g.post([u,2.47,v],[u,2.94,v],.3,tile)
    cover.bush([u,2.94,v],.44,idx,random)
  }
  for(const [a,b,c,d] of authoritySource.boundaries.piers) {
    const n=Math.ceil((d-b)/.27)
    for(let i=0;i<n;i++)g.box([(a+c)/2,1.28,b+(d-b)*(i+.5)/n],[c-a,.19,(d-b)/n-.012],
      [0xb77d4e,0xa86e43,0x96623d][i%3])
    for(const u of [a+.18,c-.18]){
      g.box([u,1.02,(b+d)/2],[.29,.32,d-b],timber)
      for(let i=0;i<5;i++) {
        const v=b+.19+i*(d-b-.38)/4
        g.post([u,-1.1,v],[u,1.62,v],.142,timber)
        g.ring([u,1.51,v],[.163,.163,.17],0xe5be81,[Math.PI/2,0,0])
      }
    }
  }
  g.post([73,1.35,30.7],[73,7.71,30.7],.072,trim)
  const cloth=new Geometry()
  cloth.face(teal,[0,0,0],[0,0,1.31],[0,-.76,1.31],[0,-.76,0])
  cloth.face(trim,[-.005,-.29,0],[-.005,-.29,1.31],[-.005,-.45,1.31],[-.005,-.45,0])
  const flag=cloth.build('Port signal flag',false)
  flag.position.set(73,7.63,30.7)

  const clocks=new Group()
  for(let i=0;i<4;i++){
    const face=new Group(), a=i*Math.PI/2
    face.position.set(86.8+1.967*Math.sin(a),12.6,34.15+1.967*Math.cos(a))
    face.rotation.y=a
    const dial=new Geometry()
    dial.post([0,0,-.04],[0,0,.11],1.11,bronze)
    dial.post([0,0,.1],[0,0,.145],.995,trim)
    for(let j=0;j<12;j++){
      const t=j*Math.PI/6
      dial.box([.828*Math.sin(t),.828*Math.cos(t),.15],[j%3?.053:.098,j%3?.11:.19,.04],iron,[0,0,-t])
    }
    dial.post([0,0,.145],[0,0,.29],.083,bronze)
    face.add(dial.build('Clock dial',false))
    clocks.add(face)
  }
  const ironMat=new MeshStandardMaterial({color:iron,roughness:.52})
  const handShape=new BoxGeometry()
  const hands=clocks.children.map(face=>Array.from({length:2},(_,i)=>{
    const pivot=new Group(),length=i?.78:.55
    const hand=new Mesh(handShape,ironMat)
    hand.scale.set(i?.063:.097,length,.051)
    hand.position.set(0,length*.39,.19+i*.045)
    pivot.add(hand)
    face.add(pivot)
    return pivot
  }))

  const p=new Geometry()
  for(const u of [-3.61,3.61])for(const v of [-1.19,1.03]){
    p.post([u,1.32,v],[u,5.52,v],.121,timber)
    p.post([u,4.48,v],[u*.79,5.4,v],.085,timber)
    p.box([u,1.49,v],[.38,.27,.38],rocks[1])
  }
  p.box([0,5.44,0],[7.68,.29,2.52],timber)
  roof(p,0,5.57,0,7.93,3.38,.85)
  p.beveledBox([0,3.52,-.68],[6.84,3.18,.24],timber)
  p.beveledBox([0,3.52,-.49],[6.43,2.91,.22],bronze)
  p.box([0,3.62,-.35],[6.22,2.73,.08],teal)
  p.beveledBox([0,1.98,-.13],[7.16,.24,1.48],timber)
  for(const u of [-3.45,3.45]){
    p.post([u,4.68,.57],[u,5.41,.57],.044,iron)
    p.post([u,4.49,.57],[u,4.85,.57],.103,0xffc25e)
    p.post([u,4.83,.57],[u,4.91,.57],.149,iron)
    p.beveledBox([u,2.21,.07],[.66,.41,.55],teal)
    p.box([u,2.28,.35],[.29,.066,.023],bronze)
  }
  for(const side of [-1,1]){
    for(let j=0;j<=12;j++){
      const a=Math.PI*j/12
      p.beveledBox([3.61*side,4.12+1.12*Math.sin(a),-.08+1.12*Math.cos(a)],
        [.42,.27,.42],trim,[-a,0,0])
    }
    for(const v of [-1.2,1.04])p.beveledBox([3.61*side,2.81,v],[.4,2.7,.42],cream)
  }
  const jets=new Geometry()
  const fx=78.98,fz=32.3
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16
    g.beveledBox([fx+1.27*Math.sin(a),2.633,fz+1.27*Math.cos(a)],[.239,.055,.49],i%2?trim:0xe5b781,[0,a,0])
    if(i%4===0){
      const drop=(t:number):Point=>[Math.sin(a)*t*.68,1.02+.37*Math.sin(t*Math.PI)-.71*t*t,Math.cos(a)*t*.68]
      for(let k=0;k<9;k++)jets.post(drop(k/9),drop((k+1)/9),.027,0xaee7eb)
    }
  }
  g.post([fx,2.58,fz],[fx,2.93,fz],.94,teal)
  g.post([fx,2.93,fz],[fx,2.96,fz],.85,0x56aeca)
  g.ring([fx,2.95,fz],[.91,.91,.49],trim,[Math.PI/2,0,0])
  g.post([fx,2.91,fz],[fx,3.63,fz],.14,trim)
  g.post([fx,3.49,fz],[fx,3.62,fz],.37,bronze)
  const spray=jets.build('Eight fountain streams',false)
  spray.position.set(fx,2.62,fz)
  const pavilion=p.build('Career timeline veranda',true)
  pavilion.rotation.y=-Math.PI/2
  // Leave a sightline down the stair axis to the clock and plaza.
  pavilion.scale.setScalar(.58)
  pavilion.position.set(authoritySource.focus.x,.6,authoritySource.focus.z)
  // A painted frame for harbour notices beside the arrival walkway.
  g.post([74,1.35,39.24],[74,3.96,39.24],.07,timber)
  g.beveledBox([74,3.26,39.24],[.21,1.1,1.4],timber)
  g.box([73.88,3.23,39.24],[.04,.91,1.2],cream)
  for(let i=0;i<5;i++)g.box([73.85,2.94+i*.125,39.28],[.025,.025,.65+(i%2)*.21],teal)
  const island=g.build('Port Authority Island',true)
  const hall=scaleAt([85,2.4,35],1.16,1.32,civic.build('Clock hall and wings',true),clocks)
  island.add(spray,hall,pavilion,flag,grove.build('Port Authority trees',wind,true).group,
    cover.build('Port Authority ground cover',wind,true))
  const local=new Date()
  return {island,pavilion,update(time:number){
    spray.scale.y=1+.035*Math.sin(time*4)
    local.setTime(Date.now())
    const minute=dialTime(local)
    for(const [hourHand,minuteHand] of hands) {
      hourHand.rotation.z=-minute*Math.PI/360
      minuteHand.rotation.z=-minute*Math.PI/30
    }
    flag.rotation.y=.72+.14*Math.sin(time*1.9)+.023*Math.sin(time*5)
  }}
}
