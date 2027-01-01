import { CatmullRomCurve3, ShapeUtils, Vector2, Vector3, type Group } from 'three'
import { Geometry, type Point } from '../terrain/geometry'
import type { Boundaries } from '../navigation/collisions'
import { landmarks } from '../world/geography'
import { glyphs } from './home/homeVillage'

type Plan=[number,number]
type Motion=(time:number,height?:(x:number,z:number)=>number)=>void
const tau=Math.PI*2
const beam=0x58351f, oak=0x8b552d, plank=0xae7647, iron=0x424447, rail=0x87827b
const cloth=0xf1d299, gold=0xffb92c, dark=0x211b21
const rock=[0x67564e,0x574847,0x76645b,0x584d4d,0x807066,0x4c4242]
const clay=[0xb27051,0xc48962,0xa46147,0xdd986f]
const grass=[0x98aa47,0x9eb146,0x8d9d3c,0xa9b84f]
const violet=0x9d44ff,blue=0x379cff,rose=0xff46a5,cyan=0x1adadf
const lower=3.19,upper=5.32,east=4.12,crown=7.48,deck=1.24
const origin=landmarks.mine.anchor

function frame(x:number,y:number,z:number,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return (u:number,h:number,v:number):Point=>[x+c*u+s*v,y+h,z-s*u+c*v]
}

function bench(g:Geometry,outline:Plan[],bottom:number,top:number,green=false,shaft:Plan[]=[]){
  const ring=outline.map(([x,z])=>new Vector2(x,z))
  const center=ring.reduce((sum,v)=>sum.add(v),new Vector2()).divideScalar(ring.length)
  const p=(i:number,k:number):Point=>{
    const v=ring[i%ring.length],inset=center.clone().sub(v).normalize()
    const d=[0,.13+.17*Math.sin(i*7),.26,.41][k]
    return [v.x+inset.x*d,[bottom,(top+bottom)*.5+.22*Math.cos(i*4),top-.52,top][k],v.y+inset.y*d]
  }
  for(let i=0;i<ring.length;i++)for(let k=0;k<3;k++){
    const a=p(i,k),b=p(i+1,k),c=p(i+1,k+1),d=p(i,k+1)
    const palette=k===2?clay:rock
    g.face(palette[(i+k)%palette.length],a,b,d)
    g.face(palette[(i*3+k+1)%palette.length],b,c,d)
  }
  const surface=ring.map((_,i)=>new Vector2(p(i,3)[0],p(i,3)[2]))
  const tint=green?grass:[0xcf9468,0xdca878,0xe0ab78,0xdba271]
  const opening=shaft.map(([x,z])=>new Vector2(x,z))
  const vertices=[...surface,...opening]
  const floor=(i:number):Point=>[vertices[i].x,top,vertices[i].y]
  for(const [a,b,c] of ShapeUtils.triangulateShape(surface,opening.length?[opening]:[])){
    g.face(tint[(a+b+c)%4],floor(a),floor(b),floor(c))
  }
  for(let i=0;i<shaft.length;i++){
    const [x,z]=shaft[i],[u,v]=shaft[(i+1)%shaft.length]
    g.face(i%2?0x674338:0x704c39,[x,top,z],[u,top,v],[u,1.12,v],[x,1.12,z])
    g.face(dark,[x,1.12,z],[u,1.12,v],[-5.56,1.12,3.77])
  }
}

function crystal(g:Geometry,light:Geometry,x:number,y:number,z:number,size:number,color:number){
  g.rock([x,y,z],[size*.53,size*.23,size*.47],rock[1])
  for(const [u,v,scale,lean] of [[0,0,1,.086],[-.15,.04,.62,-.52],[.17,.047,.53,.67],[-.04,.21,.41,-.27],[.19,-.14,.43,.23]]){
    const h=size*scale
    const at=(i:number,t:number,r:number):Point=>{
      const a=i*tau/5+u*4
      return [x+u*size+h*(lean*t+Math.cos(a)*r),y+h*t,z+v*size+h*(Math.sin(a)*r+v*t)]
    }
    for(let i=0;i<5;i++){
      const a=at(i,0,.099),b=at(i+1,0,.099),c=at(i+1,.769,.172),d=at(i,.769,.172)
      const tip=at(0,1,0)
      light.face(i===0||i===4?color:((color>>1)&0x7f7f7f),a,b,c,d)
      light.face(i%2?color:0xefdfff,d,c,tip)
      if(i===1||i===3)light.post(a,d,.009*size,0xffedff)
    }
  }
}

function cavern(g:Geometry,light:Geometry){
  // The rail shelf spans the opening. Its underside recedes to a dark back wall.
  const arch=(i:number,k:number):Point=>{
    const a=i*Math.PI/12,r=[1,.94,.78,.61][k]*(1+.042*Math.cos(i*7+k))
    return [-.46+2.62*Math.cos(a)*r,.86+3.76*Math.sin(a)*r,[-1.12,-1.68,-2.86,-4.32][k]+.12*Math.sin(i*3)]
  }
  for(let i=0;i<12;i++){
    const edge=(j:number):Point=>[-.46+2.91*Math.cos(j*Math.PI/12),upper,-1.32]
    g.face(clay[i%4],arch(i,0),edge(i),edge(i+1),arch(i+1,0))
    for(let k=0;k<3;k++){
      const a=arch(i,k),b=arch(i+1,k),c=arch(i+1,k+1),d=arch(i,k+1)
      g.face(k===2?0x342835:rock[(i+k)%6],a,b,c)
      g.face(k===2?0x241d2b:rock[(i+2)%6],a,d,c)
    }
    g.face(0x191727,arch(i,3),arch(i+1,3),[-.46,.84,-4.45])
  }
  g.box([-.46,upper-.146,-4.02],[5.83,.275,5.42],0xd99c6d)
  g.box([-.46,upper-.48,-4.51],[5.92,.58,4.98],rock[2])
  crystal(g,light,-.4,1.05,-3.57,1.28,cyan)
  crystal(g,light,-1.46,1.08,-.92,1.42,violet)
  crystal(g,light,.86,1.03,-.91,1.28,0xffa618)
  crystal(g,light,2.05,1.05,.16,1.09,blue)
}

function cliffs(g:Geometry,light:Geometry,bounds?:Boundaries){
  bench(g,[[-12.31,3.68],[-11,-1.5],[-6,-3.5],[-2.87,-2.41],[-2.27,1.22],[-1.52,3.53],[-2.31,5.6],[-5.52,7.78],[-8.84,7.51],[-11.63,5.7]],-.8,lower,false,
    [[-6.56,3.71],[-5.74,3.03],[-4.65,3.46],[-4.73,4.13],[-5.63,4.55],[-6.43,4.16]])
  bench(g,[[-11.64,1.74],[-10.48,-3.05],[-7.1,-6.32],[-3.9,-4.52],[-3.42,-.39],[-5.47,1.23],[-7.61,2.44],[-10.03,2.69]],lower-.37,upper,true)
  bench(g,[[-6.74,-5.49],[-3.84,-9.59],[-1.91,-7.93],[-2.06,-1.03],[-4.28,.02],[-7.07,-.27]],.6,upper)
  bench(g,[[1.93,-8.49],[6.67,-8.14],[10.65,-5.93],[10.03,-2.84],[6.41,-1.18],[4.41,-1.71],[1.72,-3.33]],.33,upper)
  bench(g,[[-6.88,-5.44],[-4.81,-9.92],[.31,-11.56],[4.71,-8.06],[4.33,-5.98],[1.72,-5.4],[-1.82,-5.11],[-4.99,-3.95]],.73,crown,true)
  bench(g,[[3.72,-3.71],[9.02,-5.34],[11.07,-3.79],[12.39,-.3],[11.07,1.81],[8.48,2.76],[5.36,2.59],[4.23,.72]],-.8,east)
  cavern(g,light)
  for(const [x,z,r] of [[-11.37,4.01,1.27],[-9.41,7.37,.76],[-7.85,7.85,.84],[-5.17,7.32,.64],
    [-2.31,4.02,.49],[2.4,-.31,.71],[3.01,.38,.62],[4.83,2.31,.96],[8.13,2.71,.94],[10.37,2.14,1.11],[12.04,.71,1.25]]){
    g.rock([x,.27,z],[r,r*1.31,r*.86],rock[Math.floor(r*9)%6])
    if(z>5||x>4)bounds?.circle(origin.x+x,origin.z+z,r)
  }
  for(const [x,y,z,h,c] of [[-10.62,.12,6.14,1.61,0x875ef8],[-7.18,lower,3.15,1.01,violet],[-4.04,upper,-3.18,1.32,rose],
    [-.09,upper,-4.45,1.01,blue],[7.06,east,-.65,.97,violet],[10.35,.16,2.84,1.83,rose],[8.87,2.17,2.41,1.02,0x31ed9d]]){
    crystal(g,light,x,y,z,h,c)
    if(y<1)bounds?.circle(origin.x+x,origin.z+z,h*.5)
  }
}

function portal(g:Geometry,light:Geometry,x:number,y:number,z:number,yaw:number,lamp=true){
  const p=frame(x,y,z,yaw)
  g.box(p(0,.634,0),[1.42,1.41,.15],dark,[0,yaw,0])
  for(const s of [-1,1]){
    g.post(p(.706*s,-.14,.14),p(.706*s,1.42,.14),.091,beam)
    g.post(p(.69*s,.89,.18),p(.3*s,1.36,.18),.057,oak)
    g.face(0x493022,p(.66*s,0,.137),p(.47*s,0,.085),p(.47*s,1.38,.085),p(.66*s,1.38,.137))
  }
  g.box(p(0,1.413,.19),[1.746,.171,.21],oak,[0,yaw,0])
  if(lamp){
    for(let i=-3;i<=3;i++)g.box(p(.239*i,1.54,.22),[.229,.08,.69],i%2?oak:plank,[.14,yaw,0])
    lantern(g,light,p(.937,1.12,.327))
  }
}

function lantern(g:Geometry,light:Geometry,[x,y,z]:Point){
  g.post([x,y-.14,z],[x,y+.33,z],.032,iron)
  for(const h of [-.11,.12])g.box([x,y+h,z],[.194,.06,.194],beam)
  light.box([x,y,z],[.149,.206,.15],0xffb72a)
}

function track(g:Geometry,light:Geometry,y:number,points:Plan[],loads:Plan[]){
  const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,y,z)))
  const count=Math.ceil(curve.getLength()/.271)
  const at=(t:number)=>{
    const p=curve.getPointAt(t),v=curve.getTangentAt(t)
    const yaw=Math.atan2(-v.z,v.x)
    return {p:frame(p.x,y,p.z,yaw),yaw}
  }
  for(let i=0;i<=count;i++){
    const {p,yaw}=at(i/count)
    g.box(p(0,.047,0),[.116,.096,.893],i%3?oak:beam,[0,yaw,0])
    if(!i)continue
    const previous=at((i-1)/count).p
    for(const s of [-.296,.296]){
      g.post(previous(0,.132,s),p(0,.132,s),.043,rail)
      g.box(p(0,.097,s),[.103,.061,.166],iron,[0,yaw,0])
    }
  }
  for(const [t,tint] of loads){
    const {p,yaw}=at(t)
    g.box(p(0,.356,0),[1.015,.138,.656],beam,[0,yaw,0])
    for(const s of [-1,1]){
      g.box(p(0,.591,s*.369),[1.058,.424,.073],0x847364,[0,yaw,0])
      g.box(p(s*.503,.591,0),[.064,.438,.794],rail,[0,yaw,0])
      g.box(p(0,.823,s*.373),[1.113,.065,.095],rail,[0,yaw,0])
      for(const d of [-1,1]){
        g.post(p(d*.318,.267,s*.256),p(d*.318,.267,s*.377),.115,iron)
        g.post(p(d*.318,.267,s*.377),p(d*.318,.267,s*.4),.052,rail)
        g.box(p(d*.461,.616,s*.417),[.052,.411,.036],iron,[0,yaw,0])
      }
    }
    for(let i=0;i<7;i++){
      const ore=p((i-3)*.119,.763,.129*Math.cos(i*3))
      light.rock(ore,[.114,.14+.073*Math.cos(i*2),.123],i%3?tint:0xb8e9ff,[.15,i,.24])
    }
  }
}

function trestle(g:Geometry){
  const p=(t:number,h:number,s:number):Point=>[2.39+3.27*t-s*.6,h,-1.14+2.48*t+s*.8]
  for(let i=0;i<15;i++)g.box(p(i/14,east-.086,0),[.281,.169,1.24],i%2?oak:plank,[0,-.649,0])
  for(const s of [-.493,.493]){
    g.post(p(0,east-.236,s),p(1,east-.236,s),.104,beam)
    for(let i=0;i<5;i++){
      const a=i/4,b=(i+1)/4
      g.post(p(a,.58,s),p(a,east-.145,s),.088,beam)
      if(i===4)continue
      g.post(p(a,2.14,s),p(b,3.79,s),.059,oak)
      g.post(p(a,3.79,s),p(b,2.14,s),.059,oak)
      g.post(p(a,2.13,s),p(b,2.13,s),.071,beam)
    }
  }
}

function ladder(g:Geometry,x:number,z:number,y:number,top:number,lean:number){
  for(const s of [-.26,.26])g.post([x+s,y,z],[x+s+lean,top+.16,z-.72],.051,oak)
  const n=Math.ceil((top-y)/.284)
  for(let i=1;i<=n;i++){
    const f=i/(n+1),p=frame(x+lean*f,y+(top+.16-y)*f,z-.72*f)
    g.post(p(-.26,0,0),p(.26,0,0),.033,plank)
  }
}

function shed(g:Geometry,x:number,y:number,z:number,yaw:number,w:number,d:number,h:number){
  const p=frame(x,y,z,yaw)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      g.post(p(s*w,0,t*d),p(s*w,h,t*d),.084,beam)
      g.post(p(s*w,h-.56,t*d),p(s*(w-.54),h,t*d),.059,oak)
      g.post(p(s*w,h,t*d),p(0,h+w*.67,t*d),.081,beam)
    }
    g.post(p(s*w,h,-d),p(s*w,h,d),.08,beam)
    g.post(p(-w,h,s*d),p(w,h,s*d),.081,beam)
    for(let i=0;i<8;i++)g.box(p(s*w*.539,h+.33*w,(i-3.5)*(d+.18)/4),
      [w*1.36,.092,(d+.18)/4-.012],i%2?plank:0x986337,[0,yaw,-s*.599])
  }
  g.post(p(0,h+w*.688,-d-.21),p(0,h+w*.688,d+.21),.072,beam)
}

function liftingGear(g:Geometry,site:Group,animate:Motion[]){
  const p=frame(8.37,east,-1.59,-.51)
  g.box(p(0,.64,0),[1.27,1.28,1.24],iron,[0,-.51,0])
  g.box(p(0,.553,.629),[.756,1.097,.053],dark,[0,-.51,0])
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      g.post(p(s*.552,0,t*.526),p(s*.552,4.09,t*.526),.079,beam)
      for(let j=0;j<3;j++){
        const h=1.2+j*.91
        g.post(p(s*.552,h,t*.526),p(-s*.552,h+.91,t*.526),.044,oak)
        g.post(p(s*.552,h,t*.526),p(s*.552,h+.91,-t*.526),.044,oak)
      }
    }
    for(let j=0;j<4;j++){
      g.post(p(-.56,1.2+j*.91,s*.526),p(.56,1.2+j*.91,s*.526),.049,beam)
      g.post(p(s*.552,1.2+j*.91,-.54),p(s*.552,1.2+j*.91,.54),.049,beam)
    }
    g.post(p(-.38,4.05,s*.38),p(-1.97,4.81,0),.075,oak)
  }
  g.box(p(0,4.039,0),[1.46,.158,1.39],oak,[0,-.51,0])
  g.ring(p(0,4.54,0),[.436,.436,.684],iron,[0,-.51,0])
  for(let i=0;i<8;i++)g.post(p(0,4.54,0),p(.43*Math.cos(i*tau/8),4.54+.43*Math.sin(i*tau/8),0),.027,iron)
  g.post(p(0,4.983,0),p(-1.97,4.84,0),.022,dark)
  const load=new Geometry()
  load.post([0,0,0],[0,-1.57,0],.018,iron)
  load.beveledBox([0,-1.71,0],[.282,.348,.281],rail)
  const bucket=load.build('Ore hoist bucket',true)
  bucket.position.set(...p(-1.97,4.84,0))
  site.add(bucket)
  animate.push(t=>{bucket.rotation.z=.052*Math.sin(1.74*t)})
  // Smaller hand winch beside the lower loop.
  const q=frame(-3.44,lower,2.26,-.49)
  for(const s of [-1,1]){
    g.post(q(-.35,0,s*.3),q(-.35,1.01,s*.3),.067,beam)
    g.post(q(.35,0,s*.3),q(.35,1.01,s*.3),.067,beam)
    g.post(q(-.35,0,s*.3),q(.35,.94,s*.3),.042,oak)
    g.post(q(-.26,.97,s*.29),q(1.49,2.11,0),.057,oak)
    g.post(q(-.27,.97,s*.29),q(-.39,2.18,0),.054,beam)
  }
  g.box(q(0,1,0),[.99,.123,.81],oak,[0,-.49,0])
  g.post(q(-.39,2.18,0),q(1.49,2.11,0),.019,iron)
  g.post(q(1.49,2.11,0),q(1.49,.56,0),.018,iron)
  g.ring(q(1.49,.49,0),[.081,.094,.121],iron)
}

function miningLevels(g:Geometry,light:Geometry,site:Group,animate:Motion[]){
  portal(g,light,-2.79,upper,-4.41,-.31)
  portal(g,light,-3.86,lower,.35,.17,false)
  portal(g,light,2.43,east,-1.06,.85,false)
  lantern(g,light,[1.04,4.61,-.82])
  trestle(g)
  track(g,light,upper,[[-5.36,-.89],[-3.42,-2.16],[-1.06,-2.8],[.91,-3.29],[2.23,-4.37],[3.87,-6.03]],[[.32,blue],[.477,violet],[.868,blue]])
  track(g,light,lower,[[-9.38,3.22],[-8.51,4.79],[-6.83,6.19],[-4.89,6.3],[-3.05,5.12],[-2.64,3.12],[-3.75,.37]],[[.57,violet]])
  track(g,light,east,[[2.43,-1.05],[4.12,.21],[5.69,1.33],[7.52,1.86],[9.27,1.27],[9.88,-.03],[9.34,-.81],[8.12,-1.05]],[[.173,blue]])
  shed(g,3.64,upper,-5.56,-.63,1.08,1.04,1.55)
  liftingGear(g,site,animate)
  ladder(g,-5.49,1.73,lower,upper,-.41)
  ladder(g,-5.58,1.14,4.04,lower,-.11)
  ladder(g,4.56,-.83,east,upper,.39)
  ladder(g,5.44,-.58,east,upper,.31)
}

function crate(g:Geometry,x:number,y:number,z:number){
  const p=frame(x,y,z,-.58)
  g.beveledBox(p(0,.269,0),[.551,.539,.548],oak,[0,-.58,0])
  for(const s of [-1,1]){
    g.box(p(s*.225,.27,0),[.069,.57,.586],plank,[0,-.58,0])
    g.post(p(-.23,.03,s*.28),p(.23,.51,s*.28),.034,beam)
  }
}

function barrel(g:Geometry,x:number,y:number,z:number){
  g.post([x,y,z],[x,y+.683,z],.263,oak)
  for(let i=0;i<10;i++){
    const u=x+.251*Math.sin(i*tau/10),v=z+.251*Math.cos(i*tau/10)
    g.post([u,y,v],[u,y+.68,v],.018,beam)
  }
  for(const h of [.071,.469,.631])g.post([x,y+h,z],[x,y+h+.06,z],.282,iron)
}

function waterfront(g:Geometry,site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  const p=frame(4.79,deck,5.37,.726)
  const footprint=(local:ReturnType<typeof frame>,w:number,d:number)=>{
    const ring=[local(-w,0,-d),local(w,0,-d),local(w,0,d),local(-w,0,d)]
    bounds?.outline(ring.map(([x,y,z]):Point=>[origin.x+x,y,origin.z+z]))
  }
  footprint(p,2.57,1.93)
  for(let i=0;i<20;i++)g.box(p((i-9.5)*.257,-.092,0),[.245,.184,3.86],i%3?0x986644:plank,[0,.726,0])
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const x=(i-2)*1.24
      g.post(p(x,-3.26,s*1.85),p(x,.41,s*1.85),.084,beam)
      if(i<4)g.post(p(x,-.27,s*1.85),p(x+1.24,-1.38,s*1.85),.069,oak)
    }
    g.post(p(s*2.47,-2.86,0),p(s*2.47,.41,0),.088,beam)
    g.post(p(s*2.47,-.26,-1.84),p(s*2.47,-.26,1.84),.083,beam)
    g.post(p(-2.49,-.273,s*1.85),p(2.49,-.273,s*1.85),.097,beam)
  }
  // The ore bin sits above the dock, with the belt reaching past the outer piles.
  const bin=frame(4.76,deck,4.82,.726)
  shed(g,4.76,deck+1.33,4.82,.726,.73,.72,.904)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      g.post(bin(s*.69,0,t*.67),bin(s*.69,1.44,t*.67),.073,beam)
      g.post(bin(s*.69,.06,t*.67),bin(-s*.69,1.32,t*.67),.051,oak)
    }
    for(let i=-3;i<=3;i++)g.box(bin(s*.69,1.77,i*.19),[.073,.946,.173],i%2?plank:oak,[0,.726,0])
  }
  g.box(bin(0,1.72,.64),[1.23,.89,.102],dark,[0,.726,0])
  const belt=(f:number,s:number)=>bin(s,1.83-1.43*f,.59+2.97*f)
  g.face(iron,belt(0,-.284),belt(0,.284),belt(1,.284),belt(1,-.284))
  for(const s of [-1,1])g.post(belt(0,s*.284),belt(1,s*.284),.055,oak)
  for(let i=0;i<5;i++){
    const chip=new Geometry()
    chip.rock([0,.078,0],[.157,.127,.132],i%2?0x8f9eb1:0x8c83ad)
    const ore=chip.build('Ore on conveyor',false)
    site.add(ore)
    animate.push(t=>ore.position.set(...belt((i/5+t*.194)%1,0)))
  }
  for(const [u,v] of [[-1.56,-.95],[-.91,-1.06],[1.37,-.87],[1.91,-.81]]){
    const [x,,z]=p(u,0,v)
    crate(g,x,deck,z)
  }
  function vessel(x:number,z:number,yaw:number,freighter:boolean){
    const hull=new Geometry()
    const length=freighter?4.67:2.08,w=freighter ? .761:.438,h=freighter ? .657:.329
    const point=(i:number,s:number,f:number):Point=>{
      const t=i/16,r=Math.sin((freighter ? .891:.28)*(1-t)+t*3.053)**.68
      return [(t-.5)*length,h*f+.118*(2*t-1)**4,w*s*r*(.77+.23*f)]
    }
    for(let i=1;i<=16;i++){
      for(const s of [-1,1]){
        for(const [a,b,tint] of [[-.68,.18,0x913d2e],[.18,.82,0x384b55],[.82,1,plank]]){
          hull.face(freighter?tint:oak,point(i-1,s,a),point(i,s,a),point(i,s,b),point(i-1,s,b))
        }
        hull.post(point(i-1,s,1),point(i,s,1),.041,freighter?plank:beam)
      }
      const floor=freighter ? .886:.32
      hull.face(oak,point(i-1,-1,floor),point(i-1,1,floor),point(i,1,floor),point(i,-1,floor))
    }
    for(const i of [0,16])hull.face(beam,point(i,-1,-.55),point(i,1,-.55),point(i,1,1),point(i,-1,1))
    if(freighter){
      hull.box([-1.44,.969,0],[1.04,.814,1.01],cloth)
      hull.box([-1.44,1.177,0],[1.067,.347,1.044],0x354855)
      hull.box([-1.44,1.427,0],[1.166,.136,1.16],0xffebc9)
      for(const s of [-1,1])for(const u of [-.481,0,.48])hull.box([-1.44+u,1.18,s*.521],[.054,.388,.063],cloth)
      hull.post([-1.8,1.38,.23],[-1.8,1.94,.23],.081,iron)
      hull.post([-1.13,1.47,0],[-1.13,1.91,0],.026,rail)
      for(const u of [-.495,.341,1.164]){
        hull.box([u,.767,0],[.748,.352,.846],oak)
        for(const s of [-1,1]){
          hull.box([u,.929,s*.416],[.77,.221,.061],plank)
          hull.box([u+s*.351,.929,0],[.068,.221,.829],plank)
        }
        for(let i=0;i<9;i++)hull.rock([u+(i%3-1)*.186,.989,(Math.floor(i/3)-1)*.213],[.123,.106,.14],i%2?0x8998a1:0x9789bb)
      }
    }else{
      for(const u of [-.48,0,.48])hull.box([u,.313,0],[.152,.049,.653],plank)
      for(const s of [-1,1]){
        hull.post([-.17,.451,0],[.21,.067,s*.989],.029,oak)
        hull.box([.226,.066,s*1.04],[.114,.047,.356],plank,[0,s*.35,0])
      }
    }
    const boat=hull.build(freighter?'Mine supply coaster':'Mine rowing boat',true)
    boat.rotation.order='YXZ'
    boat.rotation.y=yaw
    boat.position.set(x,0,z)
    site.add(boat)
    footprint(frame(x,0,z,yaw),length*.5,w)
    animate.push((t,heightAt)=>{
      boat.position.y=heightAt?.(origin.x+x,origin.z+z)??0
      boat.rotation.x=.037*Math.sin(t*1.55+x)
      boat.rotation.z=.022*Math.cos(t*1.21+z)
    })
  }
  vessel(7.27,7.68,Math.PI+.726,true)
  vessel(2.41,10.97,-.62,false)
}

function camp(g:Geometry){
  for(const [x,y,z,a] of [[-9.39,lower,3.24,.85],[6.68,upper,-4.81,-.67]]){
    const p=frame(x,y,z,a)
    for(const side of [-1,1]){
      g.face(side>0?cloth:0xd9b67d,p(0,1.04,-.78),p(0,1.04,.78),p(side*.719,0,.78),p(side*.719,0,-.78))
      g.face(cloth,p(0,1.04,.78),p(side*.719,0,.78),p(side*.32,0,.78))
      for(const v of [-.74,.74])g.post(p(0,1.04,v),p(side*.961,0,v),.014,beam)
    }
    g.face(0x856448,p(0,1.04,-.78),p(.719,0,-.78),p(-.719,0,-.78))
    g.post(p(0,1.04,-.86),p(0,1.04,.86),.029,beam)
  }
  for(const [x,y,z] of [[-7.31,upper,.57],[-4.84,lower,5.23],[-4.59,lower,3.59],[4.54,upper,-3.43]]){
    for(const s of [-1,1]){
      g.post([x+s*.082,y,z],[x+s*.05,y+.31,z],.049,iron)
      g.post([x+s*.087,y+.519,z],[x+s*.165,y+.321,z+.04],.047,beam)
    }
    g.post([x,y+.264,z],[x,y+.564,z],.118,0x66462d)
    g.rock([x,y+.669,z],[.115,.132,.107],0xaa7146)
    g.post([x,y+.729,z],[x,y+.779,z],.148,gold)
    g.rock([x,y+.789,z],[.118,.086,.121],gold)
    g.post([x+.053,y+.126,z+.19],[x+.268,y+.587,z+.19],.017,oak)
    g.post([x+.124,y+.65,z+.19],[x+.403,y+.524,z+.19],.029,iron)
  }
  for(const [x,y,z] of [[-.81,.977,3.79],[-.37,.977,2.78],[3.39,.958,2.35],[1.49,upper,-5.31]])barrel(g,x,y,z)
  for(const [x,y,z] of [[-8.95,lower,2.92],[-.04,1,2.87],[-8.39,lower,3.26]]){
    g.post([x,y,z],[x+.109,y+.91,z],.029,oak)
    g.post([x-.139,y+.89,z],[x+.347,y+.839,z],.038,iron)
  }
  for(const [x,y,z] of [[-8.76,lower,5.023],[6.32,upper,-2.67]]){
    for(const u of [-.67,0,.67])g.post([x+u,y,z],[x+u,y+.478,z],.036,beam)
    g.post([x-.67,y+.312,z],[x+.67,y+.312,z],.031,oak)
  }
  // Ore samples on the inspection bench beside the track.
  g.box([2.47,1.47,1.66],[.924,.091,.514],oak,[.38,-.63,0])
  for(const s of [-1,1])g.post([2.47+.31*s,.88,1.66+.21*s],[2.47+.31*s,1.48,1.66+.21*s],.052,beam)
  for(let i=0;i<5;i++)g.rock([2.21+i*.127,1.57,1.47+.098*i],[.076,.104,.081],[cyan,violet,blue,rose,gold][i])
}

function grounds(g:Geometry){
  const path:Plan[]=[[-.44,-1.31],[.49,.71],[1.46,2.41],[1.32,3.94],[-.48,5.51],[-1.76,7.41],[-2.29,8.74]]
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i]
    const n=Math.ceil(Math.hypot(u-x,v-z)*4)
    for(let j=0;j<n;j++){
      const a=x+(u-x)*j/n,b=z+(v-z)*j/n
      g.post([a,.92,b],[a,.997,b],.631+.057*Math.sin(j),0xdba976)
      if(j%3===0)g.rock([a+.27*Math.cos(i+j),1,b],[.137,.028,.078],0xb58e69)
    }
  }
  for(const [x,y,z,h] of [[-9.46,upper,-.26,1.82],[-8.01,upper,.49,1.52],[-7.46,upper,-2.34,2.16],[-6.26,upper,-1.71,1.42],
    [-1.48,crown,-7.24,2.12],[-.47,crown,-6.61,1.38],[.679,crown,-8.42,2.4],[2.423,crown,-7.63,1.82]]){
    g.post([x,y-.094,z],[x,y+h,z],.096,beam)
    for(let i=0;i<4;i++){
      const a=i*2.4
      const tip:Point=[x+.411*Math.cos(a),y+h+.43*Math.sin(a),z+.381*Math.sin(a)]
      g.post([x,y+h*.49,z],tip,.056,beam)
      g.rock(tip,[.563,.652,.551],[0x759237,0x8fac3e,0x53752e,0x45662b][i])
    }
  }
  for(const [x,y,z] of [[-4.24,.83,9.96],[-11.46,lower,3.09],[10.93,east,-.86]]){
    const top:Point=[x-.22,y+2.26,z]
    g.post([x,y-.24,z],top,.092,oak)
    for(let j=0;j<10;j++){
      const a=j*2.4
      const leaf=(r:number,v:number,s=0):Point=>[top[0]+r*Math.sin(a)+s*Math.cos(a),top[1]+v,z+r*Math.cos(a)-s*Math.sin(a)]
      for(const s of [-1,1]){
        g.face(0x839831,top,leaf(.51,.176),leaf(.49,.038,s*.173))
        g.face(s>0?0x627e27:0x9ab643,leaf(.51,.176),leaf(.49,.038,s*.173),leaf(.991,-.469+.139*Math.cos(j)))
      }
    }
  }
  for(const [x,y,z,r] of [[-3.22,crown,-6.85,1.11],[-4.51,crown,-6.44,.764],[-7.01,upper,1.14,.436],
    [-6.34,upper,-1.37,.521],[.07,crown,-6.85,.41],[-4.47,.81,10.79,.469],[-.64,.75,10.58,.3],[1.65,.85,6.38,.514],
    [-8.41,lower,3.48,.266],[2.89,upper,-3.69,.38],[10.48,east,.22,.371]]){
    g.rock([x,y,z],[r,r*.807,r*.88],rock[Math.floor(r*6)%6])
    for(let i=0;i<7;i++){
      const a=i*tau/7
      g.rock([x+r+.15*Math.sin(a),y+.074,z+.15*Math.cos(a)],[.051,.054,.206],i%2?0x667c29:0x86a138,[-.61,a,0])
    }
  }
}

function sign(g:Geometry){
  const p=frame(-2.42,.87,10.51,.294)
  for(const s of [-1,1])g.post(p(s*.763,-.42,0),p(s*.763,1.99,0),.096,beam)
  for(let i=0;i<4;i++)g.beveledBox(p(0,.701+i*.322,0),[2.34,.321,.141],i%2?0x805134:0x734324,[0,.294,0])
  const letters:typeof glyphs={...glyphs,
    C:[[.7,.82,.51,1,.174,1,0,.79,0,.17,.17,0,.51,0,.7,.18]],
    S:[[.7,.82,.51,1,.16,1,0,.8,.078,.614,.61,.407,.7,.17,.53,0,.17,0,0,.16]],
    L:[[0,1,0,0,.7,0]],I:[[.35,0,.35,1],[.1,0,.6,0],[.1,1,.6,1]],
  }
  for(const [row,word] of ['CRYSTAL','MINE'].entries()){
    for(let i=0;i<word.length;i++)for(const stroke of letters[word[i]]??[]){
      const v=(k:number)=>p((i-word.length/2+.15+stroke[k])*(row ? .321 : .279),1.278-row*.544+stroke[k+1]*.386,.094)
      for(let j=2;j<stroke.length;j+=2)g.post(v(j-2),v(j),.023,cloth)
    }
  }
}

export function crystalMine(site:Group,g:Geometry,light:Geometry,bounds:Boundaries|undefined,animate:Motion[]){
  cliffs(g,light,bounds)
  miningLevels(g,light,site,animate)
  camp(g)
  grounds(g)
  waterfront(g,site,bounds,animate)
  sign(g)
}
