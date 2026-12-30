import { ShaderMaterial, CylinderGeometry, Mesh, MeshStandardMaterial } from 'three'
import { scaleAt, Geometry, randomSequence, type Point } from './geometry'
import { addRockCluster, coastalRockPalette } from './rockKit'
import { lightCoast, lighthouseSource } from './world'
import { TreeGroveBuilder } from './treeKit'
import type { WindUniform } from './foliage'
import { GroundCoverBuilder } from './groundCover'
import type { Boundaries } from './collisions'

const clay=0xb7442c, ivory=0xffedcb, wood=0x774229, iron=0x233c41, brass=0xd99b4c, teal=0x196466
const stone=[0xb7d0d4,0xd9e8dc,0x99bcc9,0xbcd9dd]
const tile=[0xc7502d,0xb44628,0xdd6837,0xae3925]
function beacon(g:Geometry) {
  const x=-73,z=41
  const at=(a:number,r:number,y:number):Point=>[x+r*Math.cos(a),y,z+r*Math.sin(a)]
  function band(y:number,r:number,h:number,end:number,color:number) {
    for(let i=0;i<32;i++) {
      const a=i*Math.PI/16,b=a+Math.PI/16
      g.face(color,at(a,r,y),at(b,r,y),at(b,end,h),at(a,end,h))
    }
  }
  for(let j=0;j<5;j++) for(let i=0;i<24;i++){
    const a=(i+j*.5)*Math.PI/12
    g.box(at(a,2.38,4.14+j*.32),[.46,.315,.612],stone[(i+j)%4],[0,-a,0])
  }
  band(5.55,2.65,5.8,2.32,ivory)
  for(let i=0;i<7;i++){
    const r=2.32-.14*i,y=5.8+1.8*i
    band(y,r,y+1.8,r-.14,i%2?ivory:clay)
  }
  for(const [a,y] of [[0,8.5],[1.5,8.5],[3,8.5],[4.5,8.5],[.72,12.1],[2.3,12.1],[3.9,12.1],[5.45,12.1],[0,15.7],[1.57,15.7],[3.14,15.7],[4.71,15.7]]){
    const r=2.32-(y-5.8)*.14/1.8
    g.beveledBox(at(a,r,y),[.22,1.2,.77],clay,[0,-a,0])
    g.box(at(a,r+.12,y),[.06,.95,.57],iron,[0,-a,0])
    g.box(at(a,r+.17,y),[.05,.05,.56],brass,[0,-a,0])
    g.box(at(a,r+.1,y-.6),[.36,.1,.94],ivory,[0,-a,0])
  }
  g.beveledBox([x+2.52,5.28,z],[.4,2.65,1.72],ivory)
  g.box([x+2.74,5.2,z],[.1,2.4,1.36],wood)
  for(let i=-3;i<=3;i++) g.box([x+2.81,5.2,z+i*.175],[.07,2.23,.164],teal)
  g.rock([x+2.88,5.15,z+.42],[.08,.08,.08],brass)
  for(const [y,r,h,end,c] of [[18.4,1.34,18.9,2,ivory],[18.9,2,19.05,2.13,iron],[19.05,2.13,19.18,1.15,iron],
    [19.18,1.15,19.6,1.12,clay],[21.35,1.13,21.45,1.53,iron],[21.45,1.53,22.35,.25,clay],[22.35,.25,22.55,0,brass]]) band(y,r,h,end,c)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    g.post(at(a,2,19.08),at(a,2,20.1),.04,iron)
    for(const y of [19.55,20.1]) g.post(at(a,2,y),at(a+Math.PI/12,2,y),.048,iron)
    if(i%2===0) {
      g.post(at(a,1.1,19.58),at(a,1.1,21.38),.065,iron)
      g.post(at(a,1.43,18.22),at(a,1.95,18.96),.085,iron)
    }
  }
  g.post([x,22.4,z],[x,23.75,z],.05,iron)
  g.post([x,23.32,z-.85],[x,23.32,z+.9],.042,brass)
  g.face(brass,[x,23,z-.63],[x,23.65,z-.63],[x,23.32,z-1.16])
  g.box([x,23.32,z+.7],[.06,.45,.65],clay)
  const glass=new Mesh(new CylinderGeometry(1.1,1.1,1.77,12,1,true),
    new MeshStandardMaterial({color:0x87dada,transparent:true,opacity:.23,roughness:.14,depthWrite:false}))
  glass.position.set(x,20.47,z)
  const lens=new Mesh(new CylinderGeometry(.51,.51,1.45,16),
    new MeshStandardMaterial({color:0xffdb86,emissive:0xffb14d,emissiveIntensity:.62}))
  lens.position.copy(glass.position)
  const ribs=new Geometry()
  for(let i=-4;i<=4;i++) ribs.ring([0,i*.153,0],[.61-i*i*.006,.61-i*i*.006,.73],0xffe8a1,[Math.PI/2,0,0])
  for(const k of [-1,1]) ribs.post([.35,-.78,k*.56],[.35,.78,k*.56],.073,brass)
  const beam=new Mesh(new CylinderGeometry(4,.52,33,32,1,true).rotateZ(-Math.PI/2),
    new ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying float range; varying float distanceToEye;
        void main(){range=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);
        distanceToEye=length(p.xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying float range; varying float distanceToEye;
        void main(){float a=.21*pow(1.-range,2.)*smoothstep(2.,9.,distanceToEye);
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

function roof(g:Geometry,x:number,y:number,z:number,width:number,depth:number) {
  for(const side of [-1,1]){
    const angle=side*.46
    const run=width/2
    const rise=run*Math.tan(.46)
    g.box([x,y+rise/2,z+side*run/2],[depth,.15,run/Math.cos(.46)],wood,[angle,0,0])
    const n=Math.ceil(depth/.23)
    for(let i=0;i<n;i++){
      const px=x+depth*((i+.5)/n-.5)
      g.post([px,y+.1,z+side*run],[px,y+rise+.1,z],.132,tile[(i*7+i%3)%4])
    }
    g.face(ivory,[x+depth*.4,y,z],[x+depth*.4,y,z+side*run*.82],[x+depth*.4,y+rise,z])
    g.post([x+depth*.5,y,z+side*run],[x+depth*.5,y+rise,z],.12,wood)
    if(side>0) g.post([x-depth*.52,y+rise+.21,z],[x+depth*.52,y+rise+.21,z],.17,clay)
  }
}

function keeper(g:Geometry) {
  g.beveledBox([-74,4.32,49],[5.6,.72,6],stone[1])
  g.beveledBox([-74,6.04,49],[5.25,2.85,5.8],ivory)
  roof(g,-74,7.39,49,7.25,6.6)
  g.box([-70.6,4.62,49],[1.9,.19,6],wood)
  g.box([-70.48,6.96,49],[2.23,.2,6.5],clay,[0,0,-.22])
  for(let i=-1;i<=1;i++) {
    const z=49+i*1.9
    g.box([-71.35,i?5.98:5.76,z],[.13,i?1.36:2.2,1.17],wood)
    g.box([-71.25,i?5.98:5.76,z],[.1,i?1.12:2.04,.98],i?iron:teal)
    if(i) for(const k of [-1,1]){
      g.box([-71.25,6,z+k*.8],[.12,1.24,.47],teal)
      for(let j=0;j<6;j++) g.box([-71.16,5.53+j*.18,z+k*.8],[.07,.11,.4],0x33867b)
    }
  }
  for(const k of [-1,1,-.34,.34]) {
    const z=49+k*2.81
    g.post([-69.85,4.65,z],[-69.85,6.8,z],.087,wood)
    g.box([-69.73,6.27,z],[.24,.36,.23],0xffbd58)
    g.box([-69.73,6.47,z],[.32,.08,.31],iron)
  }
  for(let i=0;i<3;i++) g.box([-69.54+i*.36,4.5-i*.2,49],[.42,.23,1.68],0xc89c73)
}

export function lighthouse(bounds:Pick<Boundaries, 'outline' | 'shore'>, wind: WindUniform = { value: 0 }, low = false) {
  const g=new Geometry(bounds), random=randomSequence(2601)
  const grove=new TreeGroveBuilder(low)
  const cover=new GroundCoverBuilder(low)
  const {x,z,outline}=lightCoast
  const shore=outline.map(([u,v]):Point=>[u,.055,v])
  bounds.shore(shore)
  const rings=[[1.09,-.88],[1,.055],[.964,.32],[.895,.75],[.876,2.48],[.84,2.72],[.824,3.84],[.79,4]]
  const rows=rings.map(([s,y],j)=>shore.map(([u,,v],i):Point=>{
    const cove=Math.max(0,Math.cos(i*Math.PI/40*3-.4))**8
    const scale=s-(j>1&&j<6?.067*cove:0)
    const px=x+(u-x)*scale,pz=z+(v-z)*scale
    const elevation=y+(j>2&&j<6?random()*.28:0)
    // Cut the stairwell into the east cliff, keeping the waterline untouched.
    return [px,j>1 && px>-67 && Math.abs(pz-z)<1.7 ? Math.min(elevation,1.36+(-63-px)*.65) : elevation,pz]
  }))
  const grass=0x559959
  for(let i=0;i<shore.length;i++){
    const k=(i+1)%shore.length
    const palette=[0xeed4a1,0xfff2bd,0xfff5c7,stone[i%4],0xe1edda,stone[(i+2)%4],grass]
    for(let j=0;j<7;j++) g.face(palette[j],rows[j][i],rows[j][k],rows[j+1][k],rows[j+1][i])
    g.face(grass,rows[7][i],rows[7][k],[x,4,z])
    const [u,,v]=shore[i]
    if(i%3===0 && (Math.abs(v-46)>4.5 || u<x)){
      const r=.42+random()*.95
      addRockCluster(g,u+(x-u)*.06,.22,v+(z-v)*.06,r,random,coastalRockPalette)
    }
    if(i%2===0 && (u<x || Math.abs(v-46)>5.5)){
      const [a,,b]=rows[6][i]
      cover.grass.clump([a+(x-a)*.06,3.88,b+(z-b)*.06],.84+random()*.45,random,low?1:2)
      if(random()<.35)cover.fern([a+(x-a)*.1,3.92,b+(z-b)*.1],.72+random()*.3,random)
    }
    if(i%3===0 && (u<x || Math.abs(v-46)>6)){
      const [a,,b]=rows[7][i]
      cover.bush([a+(x-a)*.07+random()*.54,4.05,b+(z-b)*.07+random()*.54],.72+random()*.35,i,random)
    }
  }
  const treeTypes = ['tall', 'wide', 'young', 'wide', 'young'] as const
  for(const [idx,[u,v,h]] of ([[-80,44,6.4],[-78,50,5.2],[-69,40,5.2],[-71,53,4.8],[-76,39,4]] as const).entries())
    grove.add(u, 3.94, v, h, treeTypes[idx % treeTypes.length], 2600 + idx * 53, idx)
  const tower=new Geometry()
  const {lens,glass}=beacon(tower)
  const signal=scaleAt([-73,4,41],1.58,1.47,tower.build('Striped beacon',true),lens,glass)
  keeper(g)
  // Stone switchback from the timber landing to the two doors.
  for(const side of [-1,1]) for(let j=0;j<12;j++){
    const t=j/11
    const u=-67.4-2.75*t,v=46+side*(1-Math.cos(t*Math.PI/2))*(side===1?3:5)
    g.rock([u,4.01,v],[.79,.09,.73],j%2?0xe2bc85:0xd9ac76,[0,j,0])
  }
  for(let i=0;i<12;i++){
    const u=-63.1-i*.36
    g.box([u,.94+i*.11,46],[.37,1.2+i*.22,2.35],0xc58a61)
    for(const k of [-1,1]) g.box([u,1.1+i*.11,46+k*1.28],[.36,1.45+i*.22,.34],stone[i%4])
  }
  for(const k of [-1,1]){
    for(let i=0;i<6;i++){
      const v=46+k*(1.83+i*.77)
      for(let j=0;j<6;j++) g.box([-64.4,.39+j*.65,v],[1.38,.64,.755],stone[Math.floor(random()*4)])
      if(i===0||i===4){
        g.post([-65,4,v],[-65,5,v],.069,iron)
        g.box([-65,5,v],[.25,.41,.25],0xffc25e)
        g.box([-65,5.25,v],[.37,.12,.37],iron)
      }
    }
    for(let i=0;i<=6;i++){
      const v=46+k*(1.6+i*.7)
      g.post([-65.43,3.89,v],[-65.43,4.91,v],.071,wood)
      if(i) for(const h of [4.32,4.76])g.post([-65.43,h,v],[-65.43,h,v-k*.7],.049,wood)
    }
    for(let i=0;i<9;i++) {
      const v=49+k*1.95+random()*.71
      cover.grass.clump([-69+random(),4.0,v],.78+random()*.35,random,1)
      if(i%2===0)cover.fern([-68.8+random(),4.02,v],.7+random()*.3,random)
      cover.flower([-68.7+random(),4.02,v],.9,random)
    }
  }
  for(const [a,b,c,d] of lighthouseSource.boundaries.piers){
    const n=Math.ceil((d-b)/.27)
    for(let j=0;j<n;j++)g.box([(a+c)/2,1.28,b+(d-b)*(j+.5)/n],[c-a,.18,(d-b)/n-.012],
      [0xac7243,0xb0794a,0x965c38][j%3])
    for(const u of [a+.17,c-.17]){
      g.box([u,1.02,(b+d)/2],[.25,.35,d-b],wood)
      for(let j=0;j<=3;j++){
        const v=b+.17+(d-b-.34)*j/3
        g.post([u,-1,v],[u,1.68,v],.134,wood)
        for(let n=0;n<3;n++)g.ring([u,1.45+n*.05,v],[.148,.148,.18],0xe8bd79,[Math.PI/2,0,0])
      }
    }
  }
  // Lookout telescope, slatted seat and signal mast.
  g.post([-67.2,4,47.13],[-67.2,5.92,47.13],.066,wood)
  for(const k of [-1,1]){
    const y=5.47+k*.19
    g.box([-67.1,y,47.13+k*.14],[.1,.28,1.06],teal)
    g.face(ivory,[-67.04,y+.14,47.13+k*.67],[-67.04,y-.14,47.13+k*.67],[-67.04,y,47.13+k*.95])
  }
  // Slatted fishing creel and a coil of line on the outer finger pier.
  for(let i=0;i<13;i++){
    const angle=i*Math.PI*2/13
    g.post([-57.23+.26*Math.cos(angle),1.38,53+.26*Math.sin(angle)],
      [-57.23+.2*Math.cos(angle),1.99,53+.2*Math.sin(angle)],.046,wood)
  }
  for(let i=0;i<6;i++){
    g.ring([-57.23,1.43+i*.11,53],[.3-i*.011,.3-i*.011,.22],0xdbad71,[Math.PI/2,0,0])
    g.ring([-57.29,1.405+i*.049,51.6],[.36,.33,.23],0xddb876,[Math.PI/2,0,0])
  }
  g.post([-66,4,42],[-66,5.3,42],.08,iron)
  g.post([-66.6,5.14,42],[-65.4,5.46,42],.145,brass)
  g.post([-65.52,5.43,42],[-65.32,5.48,42],.18,iron)
  for(const v of [43,44.4])g.box([-68,4.26,v],[.56,.52,.13],iron)
  for(let i=0;i<3;i++)g.box([-68.23+i*.23,4.55,43.7],[.21,.12,1.86],wood)
  // Keep the signal mast on the outer pier, clear of the radio sightline.
  const mastZ=48.05
  g.post([-57,1,mastZ],[-57,7,mastZ],.061,ivory)
  const flag=new Geometry()
  for(let i=0;i<3;i++)flag.face([clay,ivory,teal][i],[0,-i*.27,0],[0,-i*.27,1.34],[0,-(i+1)*.27,1.34],[0,-(i+1)*.27,0])
  const pennant=flag.build('Signal pennant',false)
  pennant.position.set(-57,6.92,mastZ)
  const island=g.build('Light station',true)
  island.add(pennant,signal,grove.build('Lighthouse trees',wind,true).group,
    cover.build('Lighthouse ground cover',wind,true))
  const station=new Geometry()
  for(const u of [-2.52,2.52])for(const v of [-1,.03]){
    station.post([u,1.28,v],[u,4.26,v],.116,wood)
    station.post([u,3.42,v],[u*.72,4.19,v],.085,wood)
    station.post([u,1.36,v],[u,1.64,v],.149,iron)
  }
  for(let i=0;i<22;i++)station.box([(i-10.5)*.225,2.78,-.25],[.215,2.78,.16],i%3?wood:0x874f34)
  station.box([0,4.14,-.23],[5.67,.24,2.23],wood)
  for(let i=-13;i<=13;i++) for(const k of [-1,1])
    station.post([i*.214,4.92,-.23],[i*.214,4.26,-.23+k*1.37],.134,tile[Math.abs(i)%4])
  station.post([-3,4.95,-.23],[3,4.95,-.23],.155,clay)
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
  office.rotation.y=Math.PI/2
  office.scale.setScalar(.76)
  office.position.set(lighthouseSource.focus.x,.37,lighthouseSource.focus.z)
  const needle=new Mesh(new CylinderGeometry(.012,.014,.18,6),new MeshStandardMaterial({color:clay}))
  needle.position.set(0,2.2,.506)
  const lamp=new Mesh(new CylinderGeometry(.055,.055,.08,12).rotateX(Math.PI/2),new MeshStandardMaterial({color:brass,emissive:0xff9226}))
  lamp.position.set(.69,2.2,.511)
  office.add(needle,lamp)
  island.add(office)
  return {island,office,update(time:number){
    lens.rotation.y=time*.54
    lens.material.emissiveIntensity=.91+.22*Math.cos(time*.54)
    needle.position.x=.37*Math.sin(time*1.27)
    lamp.material.emissiveIntensity=1.4+.48*Math.sin(time*2.2)
    pennant.rotation.y=.4+.13*Math.sin(time*2.2)+.035*Math.sin(time*5)
  }}
}
