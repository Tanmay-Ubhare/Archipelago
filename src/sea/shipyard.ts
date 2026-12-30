import { Group } from 'three'
import { Geometry, type Point } from './geometry'
import { yardSource } from './world'

const wood=0x83502f, dark=0x563a29, gold=0xd3a269, hemp=0xcaa379
const iron=0x253d40, teal=0x286367, brass=0xcb9859
const boards=[0xa7683d,0xbd8150,0xb77c48,0x96603b]

function unfinishedShip(g:Geometry) {
  const length=15.8
  // Each section shares the same keel, bilge and sheer stations.
  function skin(t:number,angle:number, inset=0):Point {
    const widest=Math.sin(Math.PI*t)**.61
    const y=2.52+1.12*t+1.42*((1-t)**5+.72*t**8)
    return [-76.4+length*t,y+2.76*(1-Math.cos(angle)),
      -21.2+(3.12*widest-inset)*Math.sin(angle)]
  }
  for(let i=0;i<30;i++){
    const a=skin(i/30,0), b=skin((i+1)/30,0)
    g.post(a,b,.17,dark)
  }
  const strips=23
  for(let station=1;station<=6;station++){
    const t=station/7
    for(let j=0;j<strips;j++){
      const a=-1.48+j*2.96/strips,b=-1.48+(j+1)*2.96/strips
      g.post(skin(t,a,.13),skin(t,b,.13),.193,station%3?gold:wood)
    }
    {
      const a=skin(t,-1.36,.12),b=skin(t,1.36,.12)
      g.box([a[0],2.04+t,-21.2],[.47,.34,4.6],wood)
      g.post([a[0],1.8,a[2]-.67],a,.157,wood)
      g.post([b[0],1.8,b[2]+.67],b,.157,wood)
      g.box([a[0],1.65,-21.2],[.32,.32,8.25],dark)
    }
  }
  for(const side of [-1,1])for(let i=0;i<30;i++)
    g.post(skin(i/30,side*1.46),skin((i+1)/30,side*1.46),.15,gold)
  const planks=12
  for(const side of [-1,1])for(let row=0;row<11;row++){
    // Stop just above the bilge, with staggered plank ends at the bow.
    const start=row<4?.008:(side===1?.16:.035)+(row%3)*.027
    const end=row<4?.995:(side===1?.84:.935)-(row%4)*.049
    const a=side*row*1.48/planks, b=side*(row+.975)*1.48/planks
    for(let i=0;i<18;i++){
      const u=start+(end-start)*i/18,v=start+(end-start)*(i+1)/18
      g.face(boards[(row+Math.floor(i/6))%4],skin(u,a),skin(v,a),skin(v,b),skin(u,b))
    }
  }
  for(const offset of [-1.35,1.35]){
    const z=-21.2+offset
    g.post([-76.4,1.48,z],[-60.6,2.6,z],.18,wood)
    g.post([-76.4,1.65,z],[-60.6,2.77,z],.071,iron)
    for(let i=1;i<=6;i++){
      const x=-76.4+length*i/7
      g.box([x,1.63+i*.077,z],[.41,.55+i*.159,.43],dark)
    }
  }
}

export function shipyard() {
  const g=new Geometry()
  for(let i=0;i<58;i++){
    const z=-24+i*15.5/58
    g.box([-64,1.29,z+.134],[14,.19,.252],boards[i%4])
    if(i%7===0)for(const x of [-70.77,-67,-61,-57.22]) {
      g.post([x,-1.3,z+.134],[x,1.61,z+.134],.137,dark)
      g.ring([x,1.5,z+.134],[.163,.163,.18],hemp,[Math.PI/2,0,0])
    }
  }
  for(const x of [-70.8,-67,-61,-57.2])g.box([x,1.02,-16.25],[.31,.37,15.5],dark)
  for(let i=0;i<15;i++)g.box([-57+(i+.5)*4/15,1.29,-12.35],[.25,.19,2.1],boards[i%4])
  for(const x of [-56.7,-53.2])for(const z of [-13.19,-11.52])
    g.post([x,-1.1,z],[x,1.63,z],.13,dark)
  for(const x of [-70.65,-57.64])for(let i=0;i<8;i++) {
    const z=-15-i*1.08
    g.post([x,1.36,z],[x,2.49,z],.078,dark)
    if(i)g.post([x,2.2,z],[x,2.24,z+1.08],.044,hemp)
  }
  for(let i=0;i<44;i++){
    const z=-22+(i+.5)*11.6/44
    g.box([-77.5,1.29,z],[13,.19,11.6/44-.012],boards[i%4])
  }
  for(const x of [-83.71,-78.3,-72.07]){
    g.box([x,1.02,-16.2],[.27,.37,11.6],dark)
    for(const z of [-21.67,-18.03,-14.34,-10.66]) g.post([x,-1.3,z],[x,1.58,z],.137,dark)
  }
  const hull=new Geometry()
  unfinishedShip(hull)
  const slip=hull.build('Ribbed hull and scaffolding',true)
  slip.position.set(-7.25,0,5.7)
  // Keep the slip open. The joinery shed sits behind the keel.
  const canopy=new Geometry()
  canopy.box([-75.45,1,-15.5],[10,1,10],wood)
  for(const x of [-79.3,-71.6]){
    for(const side of [-1,1]){
      const z=-15.5+side*4.46
      canopy.beveledBox([x,4.65,z],[.37,6.58,.39],wood)
      canopy.box([x,1.68,z],[.54,.6,.54],dark)
      for(const y of [2.02,7.29])canopy.box([x,y,z],[.43,.13,.46],brass)
      canopy.post([x,6.31,z],[x,7.81,z-side*1.31],.15,wood)
      canopy.post([x,7.86,z],[x,9.86,-15.5],.18,dark)
    }
    canopy.box([x,7.76,-15.5],[.35,.32,9.6],wood)
    canopy.post([x,7.76,-15.5],[x,9.87,-15.5],.135,wood)
  }
  for(const side of [-1,1]){
    canopy.box([-75.45,7.78,-15.5+side*4.46],[8.46,.34,.37],dark)
    canopy.box([-75.45,8.92,-15.5+side*2.36],[8.61,.19,5.3],0xae4830,[side*.42,0,0])
    for(let i=0;i<28;i++){
      const x=-79.63+i*.31
      canopy.post([x,10.09,-15.5],[x,7.94,-15.5+side*4.79],.114,i%3?0xc56439:0xe88251)
    }
  }
  canopy.post([-79.82,10.16,-15.5],[-71.08,10.16,-15.5],.18,0xb14c33)
  const joinery=canopy.build('Joinery canopy',true)
  joinery.position.set(0,1.35,-8.7)
  for(const x of [-79,-72])g.post([x,-1,-20],[x,3,-20],.32,dark)
  // Timber stack, painted crate ends and a hand-operated derrick.
  for(let row=0;row<5;row++)for(let i=0;i<4;i++)
    g.box([-60.95+i*.23,1.5+row*.115,-15.65],[.21,.091,3.71],boards[(row+i)%4])
  for(const [x,z,h] of [[-59.2,-17.9,.79],[-60.2,-18.43,.59],[-70.11,-14.01,.67]]){
    g.beveledBox([x,1.39+h/2,z],[.91,h,.79],wood)
    for(const k of [-1,1])g.box([x+k*.31,1.39+h/2,z+.403],[.086,h,.06],gold)
  }
  const post:Point=[-58.04,1.4,-17.54], tip:Point=[-60.8,7.45,-17.86]
  g.post(post,[-58.04,7.15,-17.54],.155,dark)
  g.post([-58.04,3.4,-17.54],tip,.126,wood)
  g.post([-58.04,7.15,-17.54],tip,.041,hemp)
  for(const side of [-1,1])g.post([-58.04,5.43,-17.54],[-58.04,1.36,-17.54+side*1.51],.091,wood)
  const rig=new Geometry()
  rig.post([0,0,0],[0,-3.17,0],.026,hemp)
  rig.beveledBox([0,-3.14,0],[.28,.32,.22],0xcb8e3f)
  rig.ring([0,-3.42,0],[.126,.161,.17],iron)
  const hook=rig.build('Derrick hook',false)
  hook.position.set(...tip)
  const pennant=new Geometry()
  g.post([-69.3,1.39,-9.42],[-69.3,7.4,-9.42],.068,wood)
  pennant.face(0xb85a32,[0,0,0],[0,0,1.28],[0,-.73,0])
  pennant.face(hemp,[.003,-.23,0],[.003,-.23,.86],[.003,-.38,.61],[.003,-.38,0])
  const flag=pennant.build('Shipwright flag',false)
  flag.position.set(-69.3,7.39,-9.42)
  const fan=new Group()
  fan.position.set(-61.46,4.77,-13.1)
  const blades=new Geometry()
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5
    blades.box([.18*Math.cos(a),.18*Math.sin(a),0],[.29,.1,.048],iron,[0,0,a+.33])
  }
  fan.add(blades.build('Ventilator',false))

  const shed=new Geometry()
  for(const u of [-3.59,3.59])for(const v of [-1.23,1.18]){
    shed.post([u,1.34,v],[u,5.6,v],.139,dark)
    shed.post([u,4.42,v],[u*.7,5.55,v],.095,wood)
  }
  shed.box([0,5.51,0],[7.63,.27,2.62],wood)
  for(let i=0;i<35;i++)for(const side of [-1,1]) {
    const u=(i-17)*.229
    shed.post([u,6.79,-.14],[u,5.68,-.14+side*1.61],.135,[0xa4422f,0xbc5238,0xcc6542][i%3])
  }
  shed.post([-4.03,6.88,-.14],[4.03,6.88,-.14],.156,0xab4730)
  shed.beveledBox([0,3.56,-.64],[6.75,3.13,.23],wood)
  shed.beveledBox([0,3.56,-.47],[6.42,2.94,.23],brass)
  shed.box([0,3.6,-.33],[6.2,2.78,.072],teal)
  shed.beveledBox([0,2.01,-.07],[7.14,.26,1.61],dark)
  for(const u of [-3.32,3.32]){
    shed.post([u,4.56,.67],[u,5.51,.67],.042,iron)
    shed.post([u,4.46,.67],[u,4.89,.67],.11,0xffcb6e)
    shed.post([u,4.88,.67],[u,4.96,.67],.15,iron)
    shed.beveledBox([u,1.6,-.14],[.71,.72,.51],teal)
    shed.box([u,1.72,.127],[.28,.063,.042],brass)
  }
  for(let i=0;i<6;i++){
    shed.ring([-3.22,2.155+i*.042,.23],[.225,.21,.188],hemp,[Math.PI/2,0,0])
    shed.post([3.07+i*.083,2.15,-.09],[3.28+i*.05,2.15,.2],.026,i%2?wood:iron)
  }
  // Lofting diagram painted on the board beside the workbench.
  shed.box([-3.99,3.42,-.32],[.62,.86,.094],gold)
  for(let i=0;i<5;i++){
    const u=-4.21+i*.106
    shed.post([u,3.19,-.263],[u,3.67,-.263],.009,teal)
  }
  for(let i=0;i<8;i++){
    const u=-4.22+i*.058
    shed.post([u,3.38+Math.sin(i*Math.PI/8)*.2,-.255],
      [u+.058,3.38+Math.sin((i+1)*Math.PI/8)*.2,-.255],.012,iron)
  }
  for(const side of [-1,1]){
    const x=side*4.06
    shed.beveledBox([x,3.45,0],[.84,4,.3],teal)
    for(let j=0;j<12;j++)shed.box([x,3.17+j*.15,.16],[.69,.11,.095],0x458683,[.28,0,0])
    for(const h of [2.2,4.95])shed.box([x,h,.18],[.82,.083,.1],brass)
    for(const h of [2.28,4.83])shed.beveledBox([side*2.39,h,.14-(h-3.5)*.19],[.49,.18,.17],brass)
  }
  shed.beveledBox([0,3.48,-.07],[6.08,2.82,.18],0x183f66,[-.19,0,0])
  shed.box([0,2.2,.34],[6.21,.12,.24],gold)
  const pavilion=shed.build('Shipwright contribution workbench',true)
  pavilion.position.set(yardSource.focus.x,0,yardSource.focus.z)
  const island=g.build('Western shipyard and building slip',true)
  island.add(pavilion,flag,fan,hook,slip,joinery)
  return {island,pavilion,update(time:number){
    hook.rotation.z=.055*Math.sin(time*1.55)
    hook.rotation.x=.048*Math.sin(time*1.21)
    fan.rotation.z=time*3.2
    flag.rotation.y=.75+.15*Math.sin(time*2.14)
  }}
}
