import type { Group } from 'three'
import { Geometry, type Point } from '../terrain/geometry'
import type { Boundaries } from '../navigation/collisions'
import { landmarks } from '../world/geography'
import { glyphs } from './home/homeVillage'

type Motion = (time:number,heightAt?:(x:number,z:number)=>number)=>void
const tau=Math.PI*2
const stone=[0xc3b38a,0xb2a37e,0xcabd9e,0xa99c80,0xc6b68f]
const moss=0x758436, shadow=0x504932, wood=0x784829, iron=0x425358, cream=0xffedc2
const {x:originX,z:originZ}=landmarks.ruins.anchor

// The temple, gates and boardwalk each have their own axes within the lagoon.
function frame(x:number,z:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return (u:number,h:number,v:number):Point=>[x+c*u+s*v,h,z-s*u+c*v]
}

function footprint(bounds:Boundaries|undefined,p:ReturnType<typeof frame>,w:number,d:number){
  const ring=[p(-w/2,0,-d/2),p(w/2,0,-d/2),p(w/2,0,d/2),p(-w/2,0,d/2)]
  bounds?.outline(ring.map(([x,y,z]):Point=>[originX+x,y,originZ+z]))
}

function vine(g:Geometry,start:Point,length:number){
  const [x,y,z]=start
  let last=start
  for(let i=1;i<=9;i++){
    const tip:Point=[x+.069*Math.sin(i*1.16+x),y-i*length/9,z+.029*Math.cos(i)]
    g.post(last,tip,.025,0x53632b)
    if(i%2)g.rock(tip,[.075,.128,.044],i%3?moss:0x92a547,[0,0,.75*Math.sin(i)])
    last=tip
  }
}

function pyramid(g:Geometry,bounds?:Boundaries){
  const x=-6.7,z=-1.32,yaw=.72
  const local=frame(x,z,yaw)
  footprint(bounds,local,6.66,6.66)
  g.beveledBox(local(0,-.68,0),[6.79,1.48,6.79],0x8e967b,[0,yaw,0])
  for(let j=0;j<6;j++){
    const w=6.38-j*.754,y=.31+j*.518
    g.beveledBox(local(0,y,0),[w,.53,w],stone[j%5],[0,yaw,0])
    g.box(local(0,y+.252,0),[w+.029,.055,w+.029],stone[(j+2)%5],[0,yaw,0])
  }
  for(let face=0;face<4;face++){
    const a=yaw+face*Math.PI/2,p=frame(x,z,a)
    for(let k=0;k<18;k++){
      g.box(p(0,.016+.185*k,3.72-k*.164),[1.03,.202,.224],stone[k%3],[0,a,0])
    }
    for(const s of [-1,1]){
      g.post(p(s*.591,-.05,3.86),p(s*.591,3.36,.817),.115,stone[2])
      for(let j=0;j<6;j++){
        const d=3.19-j*.377,h=.59+j*.518
        const u=s*(.84+(5-j)*.18)
        g.post(p(u,h,d+.021),p(u-s*.18,h,d-.37),.049,moss)
        g.post(p(u,h,d+.021),p(u+s*.045,h-.53,d+.021),.053,j%2?moss:0x879044)
      }
    }
    const wall=(u:number,h:number,w:number,d:number,color:number)=>
      g.beveledBox(p(u,h,.717),[w,d,.21],color,[0,a,0])
    wall(0,3.76,1.51,.99,shadow)
    for(const s of [-1,1]){
      wall(s*.548,3.74,.46,1.12,stone[1])
      g.box(p(s*.53,3.71,.847),[.14,1.04,.083],stone[2],[0,a,0])
    }
    g.box(p(0,3.61,.837),[.47,.83,.04],0x302e23,[0,a,0])
    wall(0,4.27,1.92,.21,stone[2])
    for(let i=-1;i<=1;i++)g.beveledBox(p(i*.56,4.68,.79),[.54,.22,.29],stone[(i+face+1)%5],[0,a,0])
    vine(g,p(.73,4.76,.947),.72+face*.15)
  }
  g.beveledBox(local(0,4.46,0),[1.98,.21,1.98],stone[0],[0,yaw,0])
}

function gate(g:Geometry,x:number,z:number,yaw:number,bounds?:Boundaries){
  const p=frame(x,z,yaw)
  for(const s of [-1,1]){
    const u=s*1.14
    const [a,,b]=p(u,0,0)
    bounds?.circle(originX+a,originZ+b,.48)
    g.box(p(u,-.56,0),[.78,1.41,.79],0x8d9279,[0,yaw,0])
    for(let j=0;j<3;j++)g.beveledBox(p(u,.424+j*.57,0),[.48,.558,.54],stone[(j+1)%5],[0,yaw,0])
    for(const h of [.23,1.72])g.box(p(u,h,0),[.63,.128,.69],stone[2],[0,yaw,0])
    vine(g,p(u+.177,2.43,.302),s>0?1.58:.81)
  }
  const arch=(i:number,r:number,v:number)=>p(r*Math.cos(i*Math.PI/9),1.63+r*Math.sin(i*Math.PI/9),v)
  for(let i=0;i<9;i++){
    for(const v of [-.27,.27])g.face(stone[i%5],arch(i,.89,v),arch(i+1,.89,v),arch(i+1,1.39,v),arch(i,1.39,v))
    for(const r of [.89,1.39])g.face(stone[(i+2)%5],arch(i,r,-.27),arch(i,r,.27),arch(i+1,r,.27),arch(i+1,r,-.27))
    g.post(arch(i,.89,.276),arch(i,1.39,.276),.016,shadow)
  }
  for(let i=-1;i<=1;i++)g.beveledBox(p(i*.91,2.93,0),[.9,.39,.61],stone[i+2],[0,yaw,0])
  const drape=(t:number)=>p(-1.13+1.68*t,2.92-.94*Math.sin(t*Math.PI),.349)
  for(let i=0;i<12;i++)g.post(drape(i/12),drape((i+1)/12),.033,0x55672f)
  vine(g,p(.37,3.12,.341),1.34)
}

function monuments(g:Geometry,bounds?:Boundaries){
  gate(g,-9.06,6.76,-.68,bounds)
  gate(g,-1.78,-5.4,-.69,bounds)
  gate(g,-.88,3.65,.77,bounds)
  for(const [x,z,h] of [[-11.9,1.41,2.69],[-4.84,-8.41,3.48],[-4.22,7.86,3.02]]){
    const p=frame(x,z,.64)
    bounds?.circle(originX+x,originZ+z,.69)
    g.box(p(0,-.32,0),[1.02,1.56,1.02],stone[3],[0,.64,0])
    g.beveledBox(p(0,.51,0),[1.12,.21,1.13],stone[0],[0,.64,0])
    const corner=(i:number,t:number)=>p((.484-.21*t)*Math.sin(i*Math.PI/2),.61+h*t,(.484-.21*t)*Math.cos(i*Math.PI/2))
    for(let j=0;j<4;j++){
      g.face(stone[j],corner(j,0),corner(j+1,0),corner(j+1,1),corner(j,1))
      g.face(stone[(j+2)%5],corner(j,1),corner(j+1,1),p(0,h+1.09,0))
    }
    for(let i=0;i<4;i++){
      const t=.19+i*.179
      const mark=(u:number,v:number)=>p(u,.61+h*t+v,.491-.21*t-Math.abs(u))
      g.post(mark(.08,0),mark(.18,.087),.023,0x88714e)
      g.post(mark(.18,.087),mark(.1,.19),.023,0x88714e)
    }
  }
  const wall=frame(-.88,3.65,.77)
  for(const i of [-5,-4,-3,3,4,5]){
    const [x,,z]=wall(i*.56,0,0)
    const h=Math.abs(i)===4 ? .85:.43
    g.beveledBox([x,h/2-.52,z],[.54,1+h,.49],stone[Math.abs(i)%5],[0,.77,0])
    bounds?.circle(originX+x,originZ+z,.32)
  }
  for(const [x,z,h] of [[.54,-3.84,.62],[1.43,1.39,1.13],[-10.34,-.3,.43]]){
    g.beveledBox([x,h/2-.68,z],[.53,h+1.36,.56],stone[0],[0,.61,0])
    bounds?.circle(originX+x,originZ+z,.33)
  }
  for(let i=0;i<21;i++)for(const s of [-1,1]){
    if((i*7+s)%9===0)continue
    const x=-4.49+i*.33+s*.19,z=.98+i*.32-s*.19
    g.beveledBox([x,-.84+.051*Math.sin(i),z],[.45,.26,.48],stone[(i+2+s)%5],[0,.74+.11*Math.cos(i),0])
  }
}

const deck=.91
function tent(g:Geometry,x:number,z:number,yaw:number,w:number,d:number){
  const p=frame(x,z,yaw)
  for(const s of [-1,1]){
    const end=(v:number)=>p(s*w,deck+.08,v)
    const ridge=(v:number)=>p(0,deck+1.69,v)
    const fold=(v:number)=>p(s*w*.73,deck+1.19,v)
    g.face(s>0?0xf1dbab:0xffefca,ridge(-d),ridge(d),fold(d),fold(-d))
    g.face(0xd7bc89,fold(-d),fold(d),end(d),end(-d))
    g.face(cream,ridge(d),end(d),p(s*w*.45,deck+.05,d+.078))
    g.face(0xc8aa72,ridge(d),fold(d),end(d))
    for(const v of [-d,d]){
      g.post(ridge(v),p(s*(w+.27),deck,v),.017,wood)
      g.post(end(v),fold(v),.035,wood)
    }
  }
  g.face(0x7c6343,p(-w,deck,-d),p(w,deck,-d),p(0,deck+1.69,-d))
  g.post(p(0,deck+1.7,-d),p(0,deck+1.7,d),.035,cream)
  g.box(p(0,deck+.045,0),[w*1.63,.071,d*1.92],0x715039,[0,yaw,0])
}

function camp(g:Geometry,bounds?:Boundaries){
  function pier(x:number,z:number,yaw:number,w:number,d:number,lift=0){
    const p=frame(x,z,yaw),n=Math.ceil(d/.31)
    footprint(bounds,p,w,d)
    for(let i=0;i<n;i++)g.box(p(0,deck+lift-.092,(i+.5)*d/n-d/2),[w,.184,d/n-.015],[0xa57146,0xb37f52,0x97613e,0xba8552][i%4],[0,yaw,0])
    for(const s of [-1,1]){
      const u=s*(w/2-.065)
      g.post(p(u,.63,-d/2),p(u,.63,d/2),.104,wood)
      const bays=Math.ceil(d/1.84)
      for(let i=0;i<=bays;i++){
        const v=(d-.12)*(i/bays-.5)
        g.post(p(u,-1.57,v),p(u,1.28,v),.092,wood)
        g.post(p(u,1.21,v),p(u,1.3,v),.1,0xc29463)
      }
    }
  }
  pier(8.16,-5.86,-.71,8.21,3.61)
  pier(6.74,-1.51,-.76,1.54,6.24,.026)
  pier(5.61,-2.27,-.71,3.51,2.95,.012)
  tent(g,7.39,-6.43,-.72,1.05,1.22)
  tent(g,5.52,-2.39,.66,.94,1.11)
  const shade=frame(9.59,-4.93,-.71)
  for(const a of [-1,1])for(const b of [-1,1]){
    const edge=shade(1.06*a,2.42,b*.93)
    g.post(shade(1.06*a,deck,b*.93),edge,.041,iron)
    if(a===1)g.face(b>0?0xf0dfb9:cream,edge,shade(0,2.86,0),shade(-a*1.06,2.42,b*.93))
    if(b===1)g.face(0xddc699,edge,shade(0,2.86,0),shade(1.06*a,2.42,-b*.93))
  }
  g.box(shade(0,1.44,0),[1.74,.11,.74],wood,[0,-.71,0])
  for(const a of [-.69,.69])g.box(shade(a,1.16,0),[.08,.53,.58],iron,[0,-.71,0])
  g.box(shade(-.3,1.56,0),[.73,.11,.46],iron,[0,-.71,0])
  g.box(shade(-.3,1.81,-.17),[.73,.44,.071],0x253747,[-.24,-.71,0])
  for(let i=0;i<5;i++){
    const x=7.82+i*.13,z=-5.18+i*.133
    g.post([x,deck,z],[x,1.58,z],.091,0x869798)
    g.post([x,1.57,z],[x,1.73,z],.046,iron)
    g.post([x,1.32,z],[x,1.41,z],.097,iron)
  }
  // A diver is fitting a regulator beside the rack of silver cylinders.
  for(const s of [-1,1]){
    g.post([7.28+s*.079,deck,-5.06],[7.28+s*.064,1.29,-5.06],.057,iron)
    g.post([7.28,1.52,-5.06+s*.13],[7.57,1.38,-5.06+s*.069],.041,iron)
  }
  g.post([7.28,1.24,-5.06],[7.28,1.59,-5.06],.138,0x274455)
  g.rock([7.28,1.69,-5.06],[.105,.14,.112],0xae744d)
  g.rock([7.26,1.77,-5.06],[.113,.084,.116],0x483421)
  for(const x of [4.86,5.09,5.32]){
    g.post([x,deck,-1.03],[x,1.52,-1.03],.103,0xf0be28)
    g.post([x,1.17,-1.03],[x,1.25,-1.03],.107,iron)
    g.post([x,1.51,-1.03],[x,1.64,-1.03],.055,iron)
  }
  for(const [x,z,color] of [[4.24,-1.71,0xe8ac26],[6.09,-.19,0x8198a4],[9.34,-3.93,0x526a76],[8.53,-4.48,0x426269]]){
    g.beveledBox([x,1.12,z],[.51,.402,.43],color,[0,-.71,0])
    g.box([x,1.28,z],[.52,.049,.45],iron,[0,-.71,0])
    g.post([x,1.33,z],[x,1.44,z],.07,iron)
  }
  for(const x of [10.46,11.16]){
    const z=-3.3-(x-10.46)*.85
    g.post([x,.61,z],[x,1.55,z],.041,iron)
    g.box([x,1.59,z],[.92,.078,1.09],0x294879,[.64,.69,0])
    const panel=(u:number,v:number):Point=>[x+u*.771+v*.511+.018,1.628-v*.597,z+v*.619-u*.637+.022]
    for(let i=-2;i<=2;i++){
      g.post(panel(i*.223,-.54),panel(i*.223,.54),.012,cream)
      g.post(panel(-.45,i*.267),panel(.45,i*.267),.012,cream)
    }
  }
  const ladder=frame(5.22,1.33,-.76)
  for(const s of [-1,1])g.post(ladder(0,1.26,s*.24),ladder(.15,-.59,s*.24),.043,wood)
  for(let i=0;i<6;i++)g.post(ladder(.029*i,1-i*.253,-.24),ladder(.029*i,1-i*.253,.24),.031,wood)
}

function launches(site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  for(const [x,z,yaw,large] of [[10.51,-.35,-.93,1],[2.86,-.69,.87,0]]){
    const g=new Geometry(),length=large?4.14:2.21,w=large ? .817:.51,h=large ? .67:.28
    const hull=(i:number,s:number,t:number):Point=>{
      const f=i/12
      return [w*s*(.61+.39*t)*(1-.964*f**4),h*t+.21*f**5,length*(f-.5)]
    }
    for(const s of [-1,1]){
      for(let i=0;i<12;i++){
        for(const [a,b,c] of [[-.67,.21,iron],[.21,.73,0xf4f1e7],[.73,.82,0x354c63],[.82,1,0xfffaee]]){
          g.face(large?c:iron,hull(i,s,a),hull(i+1,s,a),hull(i+1,s,b),hull(i,s,b))
        }
        g.post(hull(i,s,1),hull(i+1,s,1),large ? .042:.136,large?iron:0xffbc22)
        if(s===1)g.face(large?0xf1e9d5:0x657074,hull(i,-1,.91),hull(i,1,.91),hull(i+1,1,.91),hull(i+1,-1,.91))
      }
      g.beveledBox([s*w*.55,h,-length*.47],[.26,.49,.39],iron)
      if(large){
        g.post(hull(6,s,1),hull(6,s,1.35),.023,iron)
        for(let i=6;i<12;i++)g.post(hull(i,s,1.35),hull(i+1,s,1.35),.017,iron)
      }
    }
    g.face(iron,hull(0,-1,-.6),hull(0,1,-.6),hull(0,1,1),hull(0,-1,1))
    if(large){
      g.beveledBox([0,.85,-.23],[1.22,.61,1.79],0xfffaed)
      g.box([0,1.28,-.23],[1.21,.46,1.63],0x35596e)
      g.beveledBox([0,1.56,-.23],[1.38,.124,1.86],0xfffbef)
      for(const s of [-1,1]){
        for(const v of [-1.03,-.38,.24,.583])g.box([s*.59,1.28,v],[.064,.51,.065],cream)
        g.box([s*.223,1.28,.591],[.051,.51,.062],cream)
        g.post([s*.34,1.6,-.62],[s*.34,2.31,-.62],.019,iron)
      }
      g.post([0,1.61,0],[0,1.77,0],.138,0xe1e4df)
    }else{
      g.box([0,.52,.14],[.4,.51,.42],cream)
      g.box([0,.78,.12],[.44,.117,.43],iron)
      g.post([0,.29,-.41],[0,.73,-.41],.113,iron)
      g.rock([0,.83,-.41],[.115,.142,.116],0xa87955)
    }
    const boat=g.build(large?'Survey launch':'Yellow dive tender',true)
    boat.position.set(x,0,z)
    boat.rotation.y=yaw
    site.add(boat)
    footprint(bounds,frame(x,z,yaw),w*2,length)
    animate.push((t,heightAt)=>{
      boat.position.y=heightAt?.(originX+x,originZ+z)??0
      boat.rotation.x=.032*Math.sin(1.2*t+x)
      boat.rotation.z=.026*Math.sin(1.47*t+z)
    })
  }
}

function shore(g:Geometry,bounds?:Boundaries){
  const stair=frame(-.88,-12.72,.64)
  g.beveledBox(stair(0,1.37,0),[3.17,1.3,2.51],stone[3],[0,.64,0])
  for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    g.box(stair((i-2)*.61,2.04,(j-1.5)*.58),[.59,.12,.56],stone[(i+j)%5],[0,.64,0])
  }
  for(let i=0;i<6;i++)g.box(stair(0,1.94-i*.16,1.32+i*.219),[1.34,.207,.243],stone[i%5],[0,.64,0])
  for(const [x,z,r] of [[-1.49,-14.21,1.31],[1.77,-13.53,.96],[-2.16,-12.74,.86],[-3.04,-11.97,.48],[3.61,-12.33,.58],[4.52,-11.47,.32]]){
    g.rock([x,.91,z],[r,r*1.66,r],0x998673)
    g.rock([x,.93+r*1.29,z],[r*.72,r*.39,r*.72],0x718239)
    vine(g,[x,1+r*1.4,z+r*.61],r)
  }
  for(const [x,z,h] of [[-2.69,-12.82,2.98],[.37,-14.61,3.72],[3.11,-12.16,2.91]]){
    const lean=x*.17
    const top:Point=[x+lean,h+1,z]
    g.post([x,.65,z],top,.117,0x845631)
    for(let i=0;i<11;i++){
      const a=i*2.4+x
      const leaf=(r:number,v:number,w=0):Point=>[top[0]+r*Math.sin(a)+w*Math.cos(a),top[1]+v,z+r*Math.cos(a)-w*Math.sin(a)]
      for(const s of [-1,1]){
        g.face(s<0?0x688727:0x9ab545,top,leaf(.62,.31),leaf(.66,.18,.213*s))
        g.face(s<0?0x567525:0x779e31,leaf(.62,.31),leaf(.66,.18,.213*s),leaf(1.29,-.5+.28*Math.cos(i*3)))
      }
    }
  }
  for(const [x,z] of [[-3.61,-12.52],[-2.07,-11.69],[2.41,-12.45],[3.48,-11.83],[5.68,-10.26],[-.62,-10.34],[3.46,11.93]]){
    for(let i=0;i<13;i++){
      const a=i*2.4
      g.rock([x+.21*Math.sin(a),z<0?1.13:.89,z+.21*Math.cos(a)],[.104,.074,.39],i%2?0x648331:0x91a633,[-.56,a,0])
    }
  }
  for(let i=0;i<11;i++){
    const x=.38+i*.325,z=-10.84+i*.267
    for(const s of [-1,1])g.beveledBox([x+.175*s,1.14-Math.max(0,i-6)*.055,z-.219*s],[.42,.127,.52],stone[(i+s+2)%5],[0,-.67,0])
  }
  const steps=frame(3.65,-8.34,-.73)
  for(let i=0;i<10;i++)g.box(steps(0,.91-.16*i,i*.303),[1.54,.23,.32],stone[i%5],[0,-.73,0])
  footprint(bounds,frame(2.91,-7.52,-.73),1.54,2.74)
  for(const [x,z,r] of [[4.02,10.57,.54],[4.76,10.76,.26],[.02,11.55,.28]])g.rock([x,.87,z],[r,r*.83,r],0xac987e)
  const board=frame(2.2,11.7,.62)
  for(const s of [-1,1])g.post(board(s*1.15,.49,0),board(s*1.15,3.07,0),.106,wood)
  for(let i=0;i<4;i++)g.beveledBox(board(0,1.68+i*.339,0),[3.02,.34,.156],i%2?0x895533:wood,[0,.62,0])
  const letters:typeof glyphs={...glyphs,
    S:[[.7,.82,.55,1,.16,1,0,.82,.09,.61,.61,.4,.7,.19,.53,0,.16,0,0,.18]],
    K:[[0,0,0,1],[.68,1,0,.44],[.24,.64,.71,0]],
    I:[[.35,0,.35,1],[.11,1,.59,1],[.11,0,.59,0]],
  }
  for(const [row,word] of ['SUNKEN','RUINS'].entries()){
    for(let i=0;i<word.length;i++)for(const stroke of letters[word[i]]??[]){
      const p=(j:number)=>board((i-word.length/2+.15+stroke[j])*.411,2.26-row*.581+stroke[j+1]*.422,.108)
      for(let j=2;j<stroke.length;j+=2)g.post(p(j-2),p(j),.023,cream)
    }
  }
}

function cages(g:Geometry,bounds?:Boundaries){
  for(const [x,z,colour] of [[7.24,4.91,0xdc4833],[8.66,8.26,0xffc528]]){
    const p=frame(x,z,.75)
    footprint(bounds,p,1.37,1.37)
    for(const s of [-1,1]){
      for(const h of [-1.13,.31]){
        g.post(p(s*.65,h,-.65),p(s*.65,h,.65),.049,iron)
        g.post(p(-.65,h,s*.65),p(.65,h,s*.65),.049,iron)
      }
      for(let i=-3;i<=3;i++){
        g.post(p(s*.65,-1.13,i*.214),p(s*.65,.31,i*.214),.025,iron)
        g.post(p(i*.214,-1.13,s*.65),p(i*.214,.31,s*.65),.025,iron)
      }
    }
    for(let i=-2;i<=2;i++){
      g.post(p(i*.215,.31,-.65),p(i*.215,.31,.65),.021,iron)
      g.post(p(-.65,.31,i*.215),p(.65,.31,i*.215),.021,iron)
    }
    g.post(p(0,.3,0),p(0,2.01,0),.029,iron)
    g.rock(p(0,1.59,0),[.184,.261,.184],colour)
    g.face(0xe9532f,p(0,2,0),p(.49,1.86,0),p(0,1.74,0))
    g.rock(p(0,-.7,0),[.32,.34,.32],0x455c65)
  }
}

function reef(g:Geometry){
  for(const [x,z,tint] of [[-14.14,1.82,0xc65070],[-12.71,5.26,0xff9548],[-11.04,7.27,0x3cb7a8],
    [-9.37,9.11,0xca5479],[-5.21,12.1,0x8354a5],[-3.65,12.34,0xe87571],[-3.17,10.91,0x41c3b6],
    [13.79,1.71,0x955ab3],[12.19,4.31,0xdc6352],[11.13,5.86,0xf09e39],[10.49,6.51,0x8845a5]]){
    g.rock([x,-1.07,z],[1.23,.46,.84],0x66817c)
    for(let i=0;i<9;i++){
      const a=i*2.4
      const tip:Point=[x+.53*Math.sin(a),-.22+.118*Math.sin(i*4),z+.29*Math.cos(a)]
      const base:Point=[x+.29*Math.sin(a),-.89,z+.14*Math.cos(a)]
      g.post(base,tip,.059,tint)
      g.post([tip[0],tip[1]-.147,tip[2]],[tip[0]+.124,tip[1]+.05,tip[2]+.06],.043,tint)
      g.rock(tip,[.063,.074,.062],tint)
      if(i%3===0)g.rock([x+.74,-.77+i*.061,z+.18],[.42,.062,.39],i%2?0xd98a70:0xd8b078,[.16,a,.14])
      g.rock([x-.72+.14*Math.sin(a),-.63,z+.19*Math.cos(a)],[.069,.52,.074],i%2?0x49804a:0x76a445,[.45*Math.cos(a),0,.46*Math.sin(a)])
    }
  }
}

function wildlife(site:Group,animate:Motion[]){
  for(const [x,z,yaw,size,tint] of [[-6.3,5.28,.22,.81,0],[4.05,4.58,-.34,.63,0],
    [-11.65,-4.47,-.98,.51,0x568486],[-10.16,-6.15,.49,.38,0x69949f],
    [-3.38,9.52,.37,.39,0xffd72d],[-7.42,10.28,-.84,.53,0x335e75],
    [2.17,3.36,-.55,.42,0x86aaa3],[4.66,7.45,.29,.36,0x386b85],
    [6.63,8.12,-.64,.34,0xffce39],[10.32,3.71,.51,.37,0xffd129]]){
    const g=new Geometry(),fins=new Geometry()
    if(tint===0){
      g.rock([0,0,0],[.69,.27,.54],0xb89952)
      g.rock([0,.109,0],[.59,.21,.469],0x705537)
      g.rock([.73,.03,0],[.226,.141,.153],0x839247)
      for(let i=0;i<7;i++){
        const a=i*tau/6
        g.rock(i===6?[0,.279,0]:[.37*Math.cos(a),.211,.287*Math.sin(a)],[.196,.066,.14],i%2?0x99683b:0x84582d)
      }
      for(const s of [-1,1]){
        g.rock([-.38,0,s*.547],[.157,.074,.253],0x82904c,[0,-s*.57,0])
        fins.rock([.38,0,s*.547],[.157,.074,.381],0x82904c,[0,-s*.57,0])
      }
    }else{
      g.rock([0,0,0],[.61,.29,.179],tint)
      fins.face(tint,[0,0,0],[-.48,.34,0],[-.48,-.31,0])
      if(tint>0xff0000)for(const u of [-.24,.08,.32])g.rock([u,0,0],[.083,.293,.194],0x233336)
      for(const s of [-1,1])g.rock([.373,.054,.115*s],[.044,.044,.044],0x1e302f)
    }
    const animal=g.build(tint?'Reef fish':'Sea turtle',false)
    const stroke=fins.build(tint?'Tail':'Flippers',false)
    if(tint)stroke.position.x=-.41
    animal.add(stroke)
    animal.scale.setScalar(size)
    site.add(animal)
    animate.push(t=>{
      const a=t*(tint ? .48 : .24)+z
      if(tint)stroke.rotation.y=.46*Math.sin(t*6+x)
      else stroke.position.y=.085*Math.sin(t*2+x)
      animal.position.set(x+.72*Math.sin(a),-.442+.064*Math.sin(2*a),z+.336*Math.cos(a))
      animal.rotation.y=Math.atan2(.336*Math.sin(a),.72*Math.cos(a))+yaw*.21
      animal.rotation.z=.077*Math.sin(a*4)
    })
  }
}

export function sunkenRuins(site:Group,g:Geometry,bounds:Boundaries|undefined,animate:Motion[]){
  pyramid(g,bounds)
  monuments(g,bounds)
  shore(g,bounds)
  camp(g,bounds)
  launches(site,bounds,animate)
  cages(g,bounds)
  reef(g)
  wildlife(site,animate)
}
