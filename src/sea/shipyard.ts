import { Group } from 'three'
import { Geometry, type Point } from './geometry'
import { yardSource } from './world'

const wood=0x83502f, dark=0x563a29, gold=0xd3a269, hemp=0xcaa379
const iron=0x253d40, teal=0x286367, brass=0xcb9859
const boards=[0xa7683d,0xbd8150,0xb77c48,0x96603b]

// Work in the same site frame as the landing and its collision rectangles.
const slipX=-72, aft=-27.8, length=15.4, grade=1.38
const plank=[0xa67347,0xc3905b,0xaf7d51,0x96663f,0xbe8652,0xd3a673]

function unfinishedShip(g:Geometry) {
  // Horizontal sections taper to the stem, with a fuller transom in the shed.
  function skin(t:number,a:number,inset=0):Point {
    const beam=3.08*Math.pow(Math.sin(Math.PI*(.07+.93*t)),.61)
    const keel=2.69+.52*(1-t)+.96*t**6
    return [slipX+(beam-inset)*Math.sin(a),keel+2.53*(1-Math.cos(a)),aft+length*t]
  }
  for(const side of [-1,1]){
    g.box([slipX+side*1.42,1.53,-19.56],[.32,.29,17.94],dark)
    g.box([slipX+side*1.42,1.7,-19.56],[.12,.063,17.94],iron)
    for(let i=0;i<30;i++){
      const u=i/30,v=(i+1)/30
      if(side===1)g.post(skin(u,0),skin(v,0),.19,dark)
      for(let k=0;k<9;k++){
        // Fewer strakes amidships expose the ends of the oak frames.
        if(k>=6 && i>2+k%2 && i<25-k%2)continue
        const a=side*k*.16,b=side*(k+.979)*.16
        g.face(boards[(k+Math.floor(i/9))%4],skin(u,a),skin(u,b),skin(v,b),skin(v,a))
      }
      g.post(skin(u,side*.96),skin(v,side*.96),.108,wood)
      g.post(skin(u,side*.63,.19),skin(v,side*.63,.19),.084,gold)
    }
  }
  for(let i=0;i<13;i++){
    const t=.037+i*.075
    for(let j=0;j<24;j++){
      const a=-1.56+j*.13
      g.post(skin(t,a,.12),skin(t,a+.13,.12),.138,gold)
    }
    for(const side of [-1,1]){
      const [x,y,z]=skin(t,side*1.56,.12)
      g.beveledBox([x,y+.27,z],[.25,.65,.27],plank[i%6])
      g.post([x-.135,y-.03,z],[x+.135,y-.03,z],.045,iron)
    }
    if(i%3===0){
      const [,h,z]=skin(t,0)
      g.box([slipX,1.82,z],[7.58,.28,.48],dark)
      g.box([slipX,(h+1.86)/2,z],[.69,h-1.86,.55],wood)
      for(const side of [-1,1]){
        const p=skin(t,side*.85)
        g.post([slipX+side*3.28,1.86,z],p,.175,wood)
        g.post([slipX+side*1.11,1.86,z],p,.122,dark)
      }
    }
  }
  for(let j=0;j<12;j++){
    const a=-1.5+j*.25
    g.face(wood,skin(0,a),skin(0,a+.25),[slipX,5.52,aft])
  }
  g.post(skin(1,0),skin(1,1.57),.195,dark)
  for(let j=-2;j<=2;j++)g.box([slipX+j*.31,3.18,-20.5],[.296,.09,7.28],plank[j+2],[.033,0,0])
  for(const z of [-19.46,-17.7]){
    g.box([slipX,3.52,z],[2.42,.14,.43],wood)
    g.box([slipX,3.65,z],[2.32,.12,.37],gold)
  }
}

function coil(g:Geometry,x:number,y:number,z:number,r=.41){
  for(let i=0;i<5;i++)g.ring([x+.028*Math.cos(i),y+.04+i*.073,z],[r,r*.94,r],hemp,[Math.PI/2,0,0])
  g.post([x+r,y+.05,z],[x+r*1.83,y+.045,z+.31],.036,hemp)
}

function cask(g:Geometry,x:number,z:number){
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7
    g.box([x+.41*Math.sin(a),grade+.56,z+.41*Math.cos(a)],[.19,1.1,.105],boards[i%4],[0,a,0])
  }
  for(const h of [.12,.88,1.06])g.post([x,grade+h,z],[x,grade+h+.066,z],.485,iron)
  g.post([x,grade+1.11,z],[x,grade+1.15,z],.411,plank[1])
}

function crate(g:Geometry,x:number,z:number,size=1,y=grade){
  const h=size*.5
  g.box([x,y+h,z],[size,size,size],plank[1])
  for(const s of [-1,1]){
    for(let j=-2;j<=2;j++)g.box([x+j*size*.188,y+h,z+s*h],[size*.179,size*.91,.045],boards[Math.abs(j)%4])
    for(const t of [-1,1]){
      g.box([x+s*h,y+h,z+t*h],[.094,size+.065,.094],gold)
      g.box([x,y+h+t*h,z+s*h],[size,.11,.094],gold)
      g.box([x+s*h,y+h+t*h,z],[.094,.11,size],gold)
    }
    g.post([x-h,y+.04,z+s*(h+.051)],[x+h,y+size,z+s*(h+.051)],.065,gold)
    g.post([x+s*(h+.051),y+.04,z-h],[x+s*(h+.051),y+size,z+h],.065,wood)
  }
}

function bench(g:Geometry,x:number,z:number){
  for(const side of [-1,1]){
    for(const d of [-1,1])g.box([x+side*1.32,grade+.56,z+d*.39],[.118,1.13,.14],dark)
    g.box([x+side*1.32,grade+.42,z],[.13,.15,1.21],wood)
  }
  for(let j=-1;j<=1;j++)g.box([x,grade+1.16,z+j*.41],[3.37,.155,.4],plank[j+2])
  for(let i=0;i<4;i++){
    const u=x-.94+i*.63
    g.post([u,grade+1.27,z+.31],[u+.13,grade+1.27,z-.23],.043,wood)
    g.box([u+.13,grade+1.29,z-.23],[.32,.124,.115],iron,[0,-.21,0])
  }
}

// Rafters, purlins and individually sawn boards. The open seams expose the truss below.
function workshop(g:Geometry,x:number,z:number,width:number,depth:number,eave:number,rise:number,main:boolean){
  const half=width/2,back=z-depth
  const slope=Math.atan2(rise,half)
  const n=Math.round(depth/.67),step=(depth+.86)/n
  for(const side of [-1,1]){
    for(const v of [back,z-depth*.5,z]){
      const u=x+side*half
      g.box([u,(grade+eave)/2,v],[.41,eave-grade,.43],wood)
      g.beveledBox([u,grade+.35,v],[.69,.79,.72],0x948576)
      g.post([u,eave-1.47,v],[x+side*(half-1.61),eave,v],.148,wood)
      g.post([u,eave,v],[x,eave+rise,v],.19,dark)
      if(v!==z)g.post([u,eave-1.61,v],[u,eave,v+1.68],.13,wood)
      if(side===1){
        g.box([x,eave,v],[width+.5,.34,.38],plank[0])
        g.box([x,eave+rise*.5,v],[.32,rise,.34],wood)
        for(const d of [-1,1])g.post([x,eave,v],[x+d*half*.53,eave+rise*.48,v],.117,wood)
      }
    }
    for(const t of [.04,.34,.68,1])g.box([x+side*t*half,eave+rise*(1-t),z-depth/2],[.27,.33,depth+.92],dark)
    for(let i=0;i<n;i++){
      const v=back-.43+(i+.5)*step
      const board=(a:number,b:number)=>{
        const t=(a+b)/2
        g.box([x+side*half*t,eave+rise*(1-t)+.25,v],
          [Math.hypot(half,rise)*(b-a),.17,step-.024],plank[(i*5+(side+1))%6],[0,0,-side*slope])
      }
      const broken=main&&side<0&&(i===3||i===7||i===8||i===n-4)
      if(broken){board(0,.22);board(.63+i%3*.07,1.08)}
      else board(0,1.09+.016*Math.cos(i*7))
      if(i%2===0)for(const t of [.14,.94]){
        const u=x+side*t*half,h=eave+rise*(1-t)
        g.post([u,h+.31,v],[u,h+.39,v],.039,iron)
      }
    }
    for(let j=0;j<12;j++){
      const v=back+(j+.5)*depth/12
      if(main&&j>5)continue
      const height=eave-grade-.25
      g.box([x+side*half,grade+height*.5,v],[.17,height,depth/12-.038],boards[j%4])
    }
  }
  g.box([x,eave+rise+.37,z-depth/2],[.43,.29,depth+1.27],plank[2])
  for(let i=0;i<20;i++)g.box([x-width/2+(i+.5)*width/20,(grade+eave)/2,back],[width/20-.03,eave-grade,.18],boards[i%4])
  for(const h of [grade+.56,eave-.42])g.box([x,h,back+.11],[width,.18,.18],dark)
}

function yardBuildings(g:Geometry){
  workshop(g,slipX,-25.5,10.55,10.67,8.71,3.51,true)
  workshop(g,-60.72,-15.14,8.42,10.34,5.97,2.44,false)
  // Leave the runners in the sand. Plank only the sheltered work areas.
  for(const [x,z,w,d] of [[-80.38,-30.25,6.16,9.3],[-72,-32.28,10.52,7.64],[-60.72,-20.42,8.4,10.12]]){
    const n=Math.ceil(w/.46)
    for(let i=0;i<n;i++){
      const u=x-w/2+w*(i+.5)/n
      const seam=z+Math.sin(i*3.7)*1.54
      for(const side of [-1,1]){
        const end=z+side*d/2
        g.box([u,grade-.064,(end+seam)/2],[w/n-.017,.123,Math.abs(end-seam)-.02],boards[(i+side+1)%4])
      }
    }
  }
  // Lower open-sided tool bay shares the west wall of the main shed.
  for(const z of [-34.75,-30.25,-25.75]){
    g.box([-83.44,3.43,z],[.28,4.49,.28],wood)
    g.post([-83.44,5.44,z],[-77.25,7.62,z],.166,dark)
    g.post([-83.44,4.34,z],[-82.22,5.82,z],.121,wood)
  }
  for(let i=0;i<16;i++)g.box([-80.44,6.64,-34.98+i*.618],[7.11,.18,.594],plank[i%6],[0,0,.334])
  for(const z of [-28.18,-32.68])g.box([-81.55,6.41,z],[3.11,.12,.46],gold,[.06,.09,.334])
  // Round stock, spare oars and the rack of unfinished knees.
  for(let i=0;i<5;i++){
    const x=-75.62+i*.56
    g.post([x,grade,-34.58],[x+.33,grade+3.99-i*.22,-35.76],.079,plank[i])
    g.beveledBox([x+.05,grade+.56,-34.76],[.34,1.06,.13],plank[i],[-.29,0,-.08])
  }
  for(const x of [-63.88,-62.48])g.post([x,grade,-20.1],[x,4.12,-20.1],.11,dark)
  for(let i=0;i<4;i++)g.post([-64.44,2.31+i*.39,-19.97],[-61.88,2.31+i*.39,-19.97],.137,plank[i])
  for(const x of [-83.44,-77.28])g.box([x,x<-80?5.31:7.55,-30.26],[.27,.31,9.94],wood)
  for(let i=0;i<9;i++)g.box([-83.44,2.24,-34.59+i*.55],[.17,1.8,.48],boards[i%4])
  for(const [x,z] of [[-81.29,-26.7],[-79.69,-32.6],[-74.94,-33.1],[-69.28,-29.87],[-60.75,-22.4]])bench(g,x,z)
  for(const x of [-83,-81.84])cask(g,x,-24.44)
  coil(g,-83.64,grade,-26.7,.54)
  for(const x of [-77.48,-66.74]){
    for(let i=0;i<5;i++)g.ring([x,3.34,-25.24+i*.05],[.41,.67,.36],hemp)
    g.post([x,4.01,-25.6],[x,4.01,-24.94],.067,dark)
  }
  // Peg rail and hanging tools behind the joiner's bench.
  g.box([-80.7,3.68,-28.56],[4.89,.26,.18],dark)
  for(const u of [-82.96,-78.44])g.box([u,2.75,-28.56],[.19,2.82,.21],wood)
  for(let i=0;i<8;i++){
    const x=-82.43+i*.51
    g.post([x,3.72,-28.41],[x,2.97,-28.41],.045,plank[5])
    g.box([x,3,-28.4],[i%2 ? .34:.18,i%2 ? .14:.32,.107],iron)
  }
  for(const side of [-1,1])g.box([-79.47,1.68,-20.63+side*1.76],[3.4,.47,.33],dark)
  for(let j=0;j<5;j++)for(let i=0;i<6-j%2;i++){
    g.box([-80.8+i*.49+j%2*.22,2+j*.205,-20.6+.23*Math.cos(i*2+j)],
      [.464,.19,5.44-i%3*.18],plank[(i+j)%6])
  }
  for(let i=0;i<4;i++)g.box([-65.39+i*.52,grade+.1,-18.94],[.45,.18,4.21],plank[i],[0,.09,0])
  bench(g,-78.28,-16.38)
  for(const [x,z] of [[-81.62,-30.22],[-67.91,-32],[-67.91,-30.73],[-62.11,-24],[-58.9,-23.75]])crate(g,x,z,1.12)
  crate(g,-67.91,-31.26,1.04,grade+1.15)
}

function piers(g:Geometry){
  for(const [left,north,right,south] of yardSource.boundaries.piers){
    const width=right-left,depth=south-north,along=width>depth
    const x=(left+right)/2,z=(north+south)/2
    const n=Math.ceil(Math.max(width,depth)/.55)
    for(let j=0;j<n;j++){
      const t=(j+.5)/n-.5
      const u=x+(along?t*width:0),v=z+(along?0:t*depth)
      g.box([u,1.25,v],[along?width/n-.019:width,.26,along?depth:depth/n-.018],plank[(j*7+Math.floor(j/4))%6])
      for(const s of [-1,1])g.post([u+(along?0:s*(width/2-.39)),1.36,v+(along?s*(depth/2-.39):0)],
        [u+(along?0:s*(width/2-.39)),1.395,v+(along?s*(depth/2-.39):0)],.038,iron)
    }
    const steps=Math.ceil(Math.max(width,depth)/3.6)
    for(const s of [-1,1]){
      const a=along?0:s*(width/2-.2),b=along?s*(depth/2-.2):0
      g.box([x+a,1.02,z+b],[along?width:.25,.36,along ? .25:depth],dark)
      for(let j=0;j<=steps;j++){
        const t=j/steps-.5,u=x+a+(along?t*(width-.42):0),v=z+b+(along?0:t*(depth-.42))
        g.post([u,-1.17,v],[u,1.96,v],.18,dark)
        g.post([u,1.95,v],[u,1.99,v],.18,plank[1])
        if(j%2===0)for(let k=0;k<3;k++)g.ring([u,1.63+k*.057,v],[.194,.194,.18],hemp,[Math.PI/2,0,0])
      }
    }
  }
  for(const [x,z] of [[-78,-11.26],[-75.24,-10.41],[-56.74,-11.37]])crate(g,x,z,1.34)
  crate(g,-76.46,-11.06,.82)
  for(const [x,z] of [[-54.64,-11.44],[-58.24,-10.98],[-74,-11.32]])cask(g,x,z)
  for(const [x,z] of [[-80.7,-7.09],[-72.69,-4.87],[-71.5,-7.66],[-56.51,-7.88]])coil(g,x,grade,z,.51)
}

function shipwright(g:Geometry,x:number,z:number,angle:number,shirt:number){
  const c=Math.cos(angle),s=Math.sin(angle)
  const p=(u:number,y:number,v=0):Point=>[x+u*c+v*s,grade+y,z-u*s+v*c]
  for(const side of [-1,1]){
    g.post(p(side*.09,.8),p(side*.18,.1,.13*side),.093,iron)
    g.box(p(side*.18,.08,.13*side+.04),[.17,.14,.31],dark,[0,angle,0])
    g.post(p(side*.16,1.23),p(side*.27,.97),.084,shirt)
    g.post(p(side*.27,.97),p(side*.11,1.1,.32),.062,0xb7754e)
  }
  g.box(p(0,1.02),[.41,.61,.3],shirt,[0,angle,0])
  g.rock(p(0,1.51),[.172,.21,.172],0xb7754e)
  g.post(p(0,1.62),p(0,1.75),.193,0xeaa52d)
  g.box(p(0,1.62,.106),[.36,.047,.32],0xfac657,[0,angle,0])
  g.post(p(.11,1.07,.31),p(.19,1.47,.32),.035,wood)
  g.box(p(.19,1.46,.32),[.13,.115,.29],iron,[0,angle,0])
}

export const yardBuoys=[[-95,-26],[-88,-26],[-95,-22],[-88,-22],[-95,-14.25],[-88,-14.25],[-94,-11.35],[-87,-11.35]]
export const gateZ=-18.16
export const gatePosts=[-96.21,-85.79]
function courseGate(g:Geometry){
  for(const x of gatePosts){
    g.beveledBox([x,.17,gateZ],[1.42,1.19,1.42],0xb4aa93)
    g.box([x,3.43,gateZ],[.47,5.84,.47],iron)
    g.box([x,6.36,gateZ],[.59,.15,.59],0x444340)
  }
  for(let i=0;i<14;i++)for(let j=0;j<3;j++)
    g.box([-91+(i-6.5)*.72,4.46+j*.69,gateZ],[.72,.69,.113],(i+j)%2?0xfff6e3:0x202531)
}

function yardSign(g:Geometry){
  const at=(u:number,h:number,v=0):Point=>[-76.94+.8*u-.6*v,h,1.16+.6*u+.8*v]
  for(const side of [-1,1])g.box(at(side*2.34,1.97),[.26,3.57,.26],dark,[0,-.6435,0])
  for(let i=0;i<3;i++)g.beveledBox(at(0,2.19+i*.56,.18),[6.92,.544,.19],plank[i%2?3:0],[0,-.6435,0])
  for(const s of [-1,1])for(const y of [2.19,3.31])g.rock(at(s*3.17,y,.29),[.061,.061,.061],iron)
  const letters:Record<string,number[][]>={
    S:[[.7,.92,.54,1,.14,1,0,.85,0,.65,.14,.51,.55,.49,.7,.35,.7,.14,.54,0,.12,0,0,.09]],
    H:[[0,0,0,1],[.7,0,.7,1],[0,.5,.7,.5]], I:[[.35,0,.35,1],[.09,0,.61,0],[.09,1,.61,1]],
    P:[[0,0,0,1,.51,1,.7,.84,.7,.64,.51,.52,0,.52]], Y:[[0,1,.35,.5,.7,1],[.35,.5,.35,0]],
    A:[[0,0,.35,1,.7,0],[.14,.38,.56,.38]], R:[[0,0,0,1,.51,1,.7,.84,.7,.64,.51,.52,0,.52],[.36,.52,.7,0]],
    D:[[0,0,0,1,.41,1,.7,.76,.7,.24,.41,0,0,0]]
  }
  Array.from('SHIPYARD').forEach((letter,i)=>{
    for(const line of letters[letter]){
      const p=(k:number)=>at((i-3.5)*.76+(line[k]-.35)*.76,2.27+.96*line[k+1],.305)
      for(let j=2;j<line.length;j+=2)g.post(p(j-2),p(j),.052,0xffefcc)
    }
  })
  for(const [x,z,r] of [[-80.8,.8,1.05],[-79.58,1.2,.68],[-73.83,1.18,.87],[-74.46,2.19,.51]])
    g.rock([x,.84,z],[r,r*.84,r*.91],0xb4a58f)
}

export function shipyard(){
  const g=new Geometry()
  piers(g)
  yardBuildings(g)
  // Faceted escarpment behind the timber bays.
  for(const [x,z,w,h] of [[-84.9,-36.82,2.73,4.7],[-81,-38.2,3.54,7.4],[-77,-39,4.15,9.6],[-72,-40,3.19,8.6],[-68.52,-39,2.54,5.6]]){
    g.rock([x,h*.43,z],[w,h*.62,w*.81],0x918673,[.07,x,.14])
    g.rock([x,h*.88,z],[w*.82,h*.17,w*.69],0x739448,[0,x,.06])
  }
  for(const [x,z,h] of [[-84.5,-28.2,5.22],[-78.49,-35.94,8.63],[-65.5,-28,7.3],[-56,-27.82,5.96]]){
    g.post([x,.42,z],[x,grade+h,z],.18,dark)
    for(let j=0;j<5;j++){
      const a=j*2.39,u=x+Math.sin(a)*1.47,v=z+Math.cos(a)*1.47
      const y=grade+h+(j%3)*.82
      g.post([x,h-.8,z],[u,y,v],.114,wood)
      g.rock([u,y,v],[1.62,1.85,1.65],[0x66913f,0x87ab47,0x487b42][j%3])
    }
  }
  courseGate(g)
  yardSign(g)
  unfinishedShip(g)
  shipwright(g,-76.13,-19.15,1.5,0xb14536)
  shipwright(g,-67.44,-17.28,-1.71,0xd99e34)
  shipwright(g,-76.56,-10.06,2.98,0x427188)
  const post:Point=[-54.61,1.4,-17.54], tip:Point=[-55.97,7.45,-17.86]
  g.post(post,[-54.61,7.15,-17.54],.155,dark)
  g.post([-54.61,3.4,-17.54],tip,.126,wood)
  g.post([-54.61,7.15,-17.54],tip,.041,hemp)
  for(const side of [-1,1])g.post([-54.61,5.43,-17.54],[-54.61,1.36,-17.54+side*1.51],.091,wood)
  const rig=new Geometry()
  rig.post([0,0,0],[0,-3.17,0],.026,hemp)
  rig.beveledBox([0,-3.14,0],[.28,.32,.22],0xcb8e3f)
  rig.ring([0,-3.42,0],[.126,.161,.17],iron)
  const hook=rig.build('Derrick hook',false)
  hook.position.set(...tip)
  const pennant=new Geometry()
  g.post([-68.35,1.39,-10.51],[-68.35,7.4,-10.51],.068,wood)
  pennant.face(0xb85a32,[0,0,0],[0,0,1.28],[0,-.73,0])
  pennant.face(hemp,[.003,-.23,0],[.003,-.23,.86],[.003,-.38,.61],[.003,-.38,0])
  const flag=pennant.build('Shipwright flag',false)
  flag.position.set(-68.35,7.39,-10.51)
  const fan=new Group()
  fan.position.set(yardSource.focus.x+3.69,4.77,yardSource.focus.z-.1)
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
  for(let i=0;i<19;i++)shed.box([(i-9)*.427,5.86,.17],[.416,.15,3.45],plank[i%6],[.19,0,0])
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
  island.add(pavilion,flag,fan,hook)
  return {island,pavilion,update(time:number){
    hook.rotation.z=.055*Math.sin(time*1.55)
    hook.rotation.x=.048*Math.sin(time*1.21)
    fan.rotation.z=time*3.2
    flag.rotation.y=.75+.15*Math.sin(time*2.14)
  }}
}
