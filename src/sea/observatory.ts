import { CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three'
import { scaleAt, Geometry, type Point } from './geometry'
import { labSource } from './world'

const teal = 0x22545a, iron = 0x193940, plaster = 0xffead0
const copper = 0xb37548, brass = 0xd7a358, wood = 0x835332
const tiles = [0xba5234, 0xa4422c, 0xd06138]
const panels = [0xe7e8db, 0xfff6da, 0xbcced0, 0xd5e1df]

export function observatory() {
  const drum = new Geometry()
  const x = 54, z = -42, spring = 12.9, radius = 4.65
  const ring = (a: number, r: number, y: number): Point => [x+r*Math.cos(a),y,z+r*Math.sin(a)]
  for(let i=0;i<40;i++) {
    const a=i*Math.PI/20, b=a+Math.PI/20
    for(const [y,h,r,c] of [[5.75,6.33,5.13,0x914f3d],[6.33,11.93,4.51,plaster],
      [11.93,12.35,4.72,teal],[12.35,12.9,4.61,iron]]) {
      drum.face(c,ring(a,r,y),ring(b,r,y),ring(b,r,h),ring(a,r,h))
    }
    drum.face(wood,ring(a,4.52,11.32),ring(b,4.52,11.32),[x,11.32,z])
    if(i%4===0) {
      drum.beveledBox(ring(a,4.51,9.4),[.35,2.26,1.22],teal,[0,-a,0])
      drum.box(ring(a,4.73,9.4),[.12,1.86,.86],iron,[0,-a,0])
      drum.box(ring(a,4.82,9.4),[.06,.06,.86],brass,[0,-a,0])
      drum.box(ring(a,4.66,8.28),[.62,.13,1.45],plaster,[0,-a,0])
    }
  }
  const dome = new Geometry()
  const cap = (a:number,t:number):Point => [radius*Math.cos(t)*Math.cos(a),radius*Math.sin(t),radius*Math.cos(t)*Math.sin(a)]
  // A meridian slit faces the arrival channel. Raised seams divide the copper-clad panels.
  for(let i=0;i<36;i++) {
    if(i>=7 && i<11)continue
    const a=i*Math.PI/18,b=a+Math.PI/18
    for(let j=0;j<12;j++) {
      const t=j*Math.PI/24,h=t+Math.PI/24
      dome.face(panels[(i+j%2)%4],cap(a,t),cap(b,t),cap(b,h),cap(a,h))
      if(i%3===0 || i===11) dome.post(cap(a,t),cap(a,h),.055,i===11?brass:teal)
      if(i===6) dome.post(cap(b,t),cap(b,h),.077,brass)
    }
  }
  const hood=dome.build('Copper observatory dome',true,.56)
  hood.position.set(x,spring,z)
  const shutters=[-1,1].map(side=>{
    const panels=new Geometry()
    for(let i=0;i<12;i++){
      const a=Math.PI/2+side*.342,b=a-side*.13,t=i*Math.PI/24,h=t+Math.PI/24
      panels.face(copper,cap(a,t),cap(b,t),cap(b,h),cap(a,h))
      panels.post(cap(b,t),cap(b,h),.045,brass)
    }
    const door=panels.build('Meridian shutter',true)
    hood.add(door)
    return door
  })
  const mount = new Group()
  mount.position.set(x,spring+1.05,z)
  mount.scale.setScalar(.86)
  mount.rotation.order='YXZ'
  drum.post([x,11.32,z],[x,13.7,z],.29,brass)
  const optic=new Geometry()
  optic.post([0,-.9,0],[0,.1,0],.63,iron)
  optic.post([0,-.79,-1.65],[0,2.36,4.93],.44,teal)
  const shaft=(t:number):Point=>[0,t*.43,t*.9]
  for(const t of [-1.75,-1.19,-.54,1.37,2.3,3.13,4.68,5.5]) {
    optic.post(shaft(t-.12),shaft(t+.12),t>3?.72:.625,t>1?brass:copper)
  }
  optic.post([0,2.39,5.01],[0,2.43,5.08],.59,0x277f8c)
  optic.post([.62,.45,.35],[.62,1.03,1.58],.15,brass)
  optic.ring([.5,.28,.25],[.58,.58,.55],copper,[0,Math.PI/2,0])
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    optic.post([.5,.28,.25],[.5,.28+.55*Math.cos(a),.25+.55*Math.sin(a)],.03,brass)
  }
  mount.add(optic.build('Survey telescope',true,.4))
  const build=new Geometry()
  // Landing and stepped, laterite-faced ramp from the headland terrace.
  const [west,north,east,south]=labSource.boundaries.piers[0]
  for(let i=0;i<43;i++) {
    const v=north+(south-north)*(i+.5)/43
    build.box([52,1.27,v],[east-west,.2,(south-north)/43-.014],[0x97633d,0xb17a4d,0xa36b45][i%3])
  }
  for(const u of [west+.3,49,55,east-.3]) {
    build.box([u,1.04,(north+south)/2],[.27,.31,south-north],wood)
    for(let i=0;i<5;i++) {
      const v=south-.23-i*2.52
      build.post([u,-1,v],[u,1.58,v],.16,wood)
      build.ring([u,1.46,v],[.18,.18,.18],0xe0ba80,[Math.PI/2,0,0])
    }
  }
  for(let i=0;i<21;i++) {
    const v=-21.93-i*.39, h=1.42+i*.235
    const centre=53.5+.93*Math.sin(i*Math.PI/20)
    build.box([centre,h*.5,v],[2.27,h-.19,.4],i%3?0x8b4a32:0x995437)
    build.box([centre,h-.15,v],[2.1,.29,.41],i%2?0xc69a75:0xd9b089)
    for(const k of [-1,1]){
      build.box([centre+k*1.03,h-.54,v],[.31,.62,.46],0x9d573c)
      if(i%3===0) build.post([centre+k*1.19,h,v],[centre+k*1.19,h+.94,v],.04,iron)
      if(i>0) build.post([centre+k*1.19,h+.94,v],[53.5+.93*Math.sin((i-1)*Math.PI/20)+k*1.19,h+.705,v+.39],.041,iron)
    }
  }
  for(let i=0;i<16;i++){
    const u=53.5-1.5*i/15,v=-29.97-i*.415
    build.beveledBox([u,6.12,v],[2.43,.17,.44],i%2?0xc89e71:0xe5bc8b)
    if(i%3===0)for(const side of [-1,1]){
      build.post([u+side*1.17,1.35,v],[u+side*1.17,6.88,v],.095,wood)
      build.rock([u+side*1.17,6.88,v],[.146,.146,.146],brass)
    }
  }
  build.box([52,6.05,-38],[4.4,.32,3.8],0xc09970)
  for(const u of [49.9,54.1]) {
    build.post([u,7,-39.8],[u,7,-36.2],.042,teal)
    for(const v of [-39.8,-38.6,-37.4,-36.2]) build.post([u,6.2,v],[u,7,v],.045,teal)
  }
  build.beveledBox([53,7.62,-37.48],[1.43,2.87,.23],teal)
  build.box([53,7.56,-37.33],[1.13,2.58,.12],wood)
  // Auxiliary workshop and solar bench.
  build.beveledBox([62,7.18,-40],[5.7,2.54,4.7],plaster)
  build.box([62,6.04,-40],[5.95,.44,4.95],0x914f3d)
  for(const side of [-1,1]) {
    build.face(plaster,[62+side*2.85,8.43,-42.74],[62+side*2.85,9.84,-40],[62+side*2.85,8.43,-37.26])
    for(let i=0;i<29;i++) {
      const u=59+i*.215
      build.post([u,9.87,-40],[u,8.45,-40+side*2.8],.134,tiles[i%3])
    }
  }
  build.box([62,7.02,-37.57],[1.26,2.1,.16],teal)
  for(const u of [60.22,63.78]) {
    build.box([u,7.32,-37.58],[1.03,1.08,.15],wood)
    build.box([u,7.32,-37.48],[.77,.85,.13],iron)
  }
  build.post([59,9.94,-40],[65,9.94,-40],.14,tiles[0])
  build.box([58.25,6.45,-34],[.94,.98,.76],teal)
  build.post([58.25,6.7,-34],[58.25,8.22,-34],.105,iron)
  for(let i=0;i<5;i++)for(let j=0;j<3;j++) build.box([57.13+i*.55,8.08-j*.17,-34.48+j*.54],
    [.53,.1,.55],i%2?0x305666:0x395d79,[.31,0,0])
  const mast=new Geometry()
  mast.post([0,0,0],[0,3.48,0],.074,iron)
  mast.post([-1.04,2.84,0],[1.04,2.84,0],.044,iron)
  for(let i=-4;i<=4;i++) mast.post([i*.22,2.84,-.32],[i*.22,2.84,.32],.026,brass)
  const antenna=mast.build('Weather antenna',false)
  antenna.position.set(47,1.4,-23)
  const rotor=new Group()
  rotor.position.set(47,4.9,-23)
  const cups=new Geometry()
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3
    const p:Point=[.55*Math.cos(a),0,.55*Math.sin(a)]
    cups.post([0,0,0],p,.027,iron)
    cups.rock(p,[.12,.11,.13],brass)
  }
  rotor.add(cups.build('Anemometer',false))
  const shed=new Geometry()
  for(const u of [-3.68,3.68])for(const v of [-1.1,1.12]){
    shed.post([u,1.27,v],[u,5.61,v],.149,wood)
    shed.post([u,4.65,v],[u*.78,5.5,v],.083,wood)
  }
  shed.box([0,5.5,0],[7.73,.24,2.45],wood)
  for(let i=0;i<36;i++)for(const side of [-1,1]){
    const u=(i-17.5)*.22
    shed.post([u,6.47,0],[u,5.66,side*1.61],.133,tiles[i%3])
  }
  shed.post([-4,6.5,0],[4,6.5,0],.155,tiles[0])
  shed.beveledBox([0,3.56,-.64],[6.75,3.15,.21],wood)
  shed.beveledBox([0,3.56,-.5],[6.4,2.89,.19],brass)
  shed.beveledBox([0,2.01,-.11],[7.18,.3,1.55],teal)
  for(const [u,v,h] of [[4.55,.54,.66],[4.67,-.42,.41],[-4.49,-.55,.54]]) {
    shed.beveledBox([u,1.37+h*.5,v],[.86,h,.7],wood)
    for(const k of [-1,1]) shed.box([u+k*.32,1.4+h*.5,v],[.09,h+.057,.72],copper)
  }
  for(let j=0;j<3;j++){
    shed.ring([0,3.48,-.37],[1.11-j*.32,1.11-j*.32,.32],teal)
    const a=j*Math.PI/3
    shed.post([-1.25*Math.cos(a),3.48-1.25*Math.sin(a),-.32],[1.25*Math.cos(a),3.48+1.25*Math.sin(a),-.32],.041,teal)
  }
  // An engraved azimuth diagram sits beside the screen.
  shed.box([-3.64,3.3,-.41],[.65,.74,.1],0xe6c799)
  shed.ring([-3.64,3.33,-.343],[.24,.24,.09],teal)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    shed.post([-3.64,3.33,-.33],[-3.64+.19*Math.cos(a),3.33+.19*Math.sin(a),-.33],.009,teal)
  }
  for(const u of [-3.29,3.29]){
    shed.box([u,1.65,-.38],[.74,.71,.61],iron)
    shed.box([u,2.05,.22],[.65,.27,.65],wood)
    shed.post([u,4.78,.71],[u,5.5,.71],.039,iron)
    shed.post([u,4.6,.71],[u,4.91,.71],.115,brass)
    shed.post([u,4.63,.76],[u,4.86,.76],.083,0xffd27a)
  }
  const landing=shed.build('Waterfront survey pavilion',true)
  landing.scale.setScalar(.54)
  landing.position.set(labSource.focus.x,.67,labSource.focus.z)
  const desk=new Geometry()
  desk.beveledBox([0,3.46,-.57],[6.6,3.26,.38],wood)
  desk.beveledBox([0,3.46,-.38],[6.36,3.04,.1],brass)
  desk.box([0,3.46,-.31],[6.21,2.92,.065],iron)
  desk.beveledBox([0,1.85,.17],[6.92,.3,1.86],wood)
  for(const u of [-2.7,2.7])desk.post([u,.98,.13],[u,1.8,.13],.14,teal)
  const pavilion=desk.build('Observatory instrument desk',true)
  pavilion.scale.setScalar(.49)
  pavilion.position.set(x,10.93,z+.91)
  pavilion.userData.aim=(index:number,count:number,dt:number,reduced:boolean)=>{
    const k=reduced?1:1-Math.exp(-6*dt)
    const target=-1.58+.22*Math.sin(index*2*Math.PI/count)
    hood.rotation.y+=(target-hood.rotation.y)*k
    mount.rotation.y=hood.rotation.y
    mount.rotation.x+=(.13*Math.cos(index*2*Math.PI/count)-mount.rotation.x)*k
    shutters.forEach((door,i)=>{door.rotation.y=(i? -1:1)*(.165+.022*Math.cos(index*2*Math.PI/count))})
  }
  // Park the slit toward the channel outside. Aim broadside to the desk inside.
  const park=()=>{
    hood.rotation.y=mount.rotation.y=-.48
    mount.rotation.x=.05
    shutters.forEach((door,i)=>{door.rotation.y=i?-.145:.145})
  }
  pavilion.userData.park=park
  park()
  const island=build.build('Eastern observatory',true)
  const fan = new Group()
  fan.position.set(64.5,7.7,-37.32)
  const grille = new Mesh(new CylinderGeometry(.39,.39,.11,14).rotateX(Math.PI/2),new MeshStandardMaterial({color:iron}))
  grille.position.z=-.1
  fan.add(grille)
  const blades=new Geometry()
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5
    blades.box([Math.cos(a)*.195,Math.sin(a)*.195,0],[.32,.09,.08],copper,[0,0,a+.34])
  }
  fan.add(blades.build('Workshop fan',false))
  const windsock=new Geometry()
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,b=(i+1)*Math.PI/5
    windsock.face(i%2?0xffecd6:0xb94a30,[.22*Math.cos(a),.22*Math.sin(a),0],
      [.22*Math.cos(b),.22*Math.sin(b),0],[.097*Math.cos(b),.097*Math.sin(b)-.17,.9],[.097*Math.cos(a),.097*Math.sin(a)-.17,.9])
  }
  const flag=windsock.build('Survey windsock',false)
  flag.position.set(47,4.37,-23)
  const observatory=scaleAt([x,5.75,z],1.52,1.42,drum.build('Rotunda',true),mount,hood,pavilion)
  island.add(landing,observatory,antenna,rotor,fan,flag)
  return { island,pavilion,update(time:number) {
    rotor.rotation.y=time*2.4
    fan.rotation.z=time*3.4
    flag.rotation.y=.6+.2*Math.sin(time*1.5)
  }}
}
