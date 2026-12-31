import type { Group } from 'three'
import { Geometry, type Point } from './geometry'
import type { Boundaries } from './collisions'
import { landmarks } from './geography'
import { glyphs } from './homeVillage'

type Motion=(t:number,heightAt?:(x:number,z:number)=>number)=>void
const origin=landmarks.roots.anchor
const tau=Math.PI*2, yaw=-Math.PI/4, k=Math.SQRT1_2
const beam=0x754d34, oak=0xb08050, dark=0x49392d, cream=0xffefce, iron=0x47545b
const planks=[0xbc915e,0xc39866,0xb3875b,0xad7e51]

// Boardwalk grid. U goes down-right and V down-left in the arrival view.
const p=(u:number,y:number,v:number):Point=>[(u-v)*k,y,(u+v)*k]
function box(g:Geometry,u:number,y:number,v:number,w:number,h:number,d:number,color:number,roll=0){
  g.box(p(u,y,v),[w,h,d],color,[0,yaw,roll])
}
function block(bounds:Boundaries|undefined,ring:Point[]){
  bounds?.outline(ring.map(([x,y,z]):Point=>[origin.x+x,y,origin.z+z]))
}
function platform(g:Geometry,bounds:Boundaries|undefined,u:number,v:number,w:number,d:number,y:number){
  const a=u-w/2,b=u+w/2,c=v-d/2,e=v+d/2
  block(bounds,[p(a,0,c),p(b,0,c),p(b,0,e),p(a,0,e)])
  const along=w>d,len=along?w:d,n=Math.ceil(len/.19)
  for(let i=0;i<n;i++){
    const offset=len*((i+.5)/n-.5)
    box(g,along?u+offset:u,y-.054,along?v:v+offset,along?len/n-.009:w,.107,along?d:len/n-.009,planks[i%4])
  }
  for(const s of [-1,1]){
    box(g,u,y-.155,v+s*(d/2-.09),w,.16,.13,beam)
    box(g,u+s*(w/2-.09),y-.161,v,.13,.16,d,beam)
    const count=Math.ceil(len/1.43)
    for(let i=0;i<=count;i++){
      const t=(i/count-.5)*(len-.17)
      const x=along?u+t:u+s*(w/2-.09),z=along?v+s*(d/2-.09):v+t
      g.post(p(x,-1.5,z),p(x,y+.065,z),.073,beam)
      g.post(p(x,y-.37,z),p(x,y-.3,z),.078,dark)
    }
  }
}

function rail(g:Geometry,a:number,b:number,c:number,d:number,h:number,end=h){
  const n=Math.ceil(Math.hypot(c-a,d-b)/1.25)
  for(let i=0;i<=n;i++){
    const t=i/n
    box(g,a+(c-a)*t,h+(end-h)*t+.29,b+(d-b)*t,.076,.63,.076,beam)
  }
  for(const y of [.24,.54])g.post(p(a,h+y,b),p(c,end+y,d),.036,oak)
}

function steps(g:Geometry,a:number,b:number,h:number,c:number,d:number,y:number,w:number){
  const n=Math.ceil(Math.abs(y-h)/.155),across=a!==c
  for(let i=0;i<n;i++){
    const t=(i+.5)/n
    box(g,a+(c-a)*t,h+(y-h)*t-.04,b+(d-b)*t,across?Math.abs(a-c)/n+.036:w,.08,across?w:Math.abs(b-d)/n+.036,oak)
  }
  for(const s of [-1,1]){
    const x=across?0:s*w/2,z=across?s*w/2:0
    g.post(p(a+x,h-.1,b+z),p(c+x,y-.1,d+z),.064,beam)
    rail(g,a+x,b+z,c+x,d+z,h,y)
  }
}

function surveyLab(g:Geometry,bounds?:Boundaries){
  platform(g,bounds,-1.6,0,4.16,4.4,1.02)
  for(const s of [-1,1]){
    for(const v of [-1.58,1.58])box(g,-1.6+s*1.18,1.98,v,.119,2,.119,beam)
    box(g,-1.6+s*1.18,2.86,0,.13,.17,3.64,beam)
    for(let i=0;i<13;i++){
      const v=(i-6)*.298
      box(g,-1.6+s*.806,3.41,v,1.919,.065,.294,i%3?0xd3d4cb:0xe4e3db,-s*.565)
      box(g,-1.6+s*.805,3.458,v+.144,1.925,.041,.026,0x919798,-s*.565)
    }
    for(const v of [-1.59,1.59]){
      g.post(p(-1.6,3.89,v),p(-1.6+s*1.55,2.895,v),.068,beam)
      g.post(p(-1.6,2.87,v),p(-1.6+s*1.18,2.87,v),.058,beam)
      g.post(p(-1.6+s*.99,2.88,v),p(-1.6,3.78,v),.041,beam)
    }
    rail(g,-3.59,s*2.1,-2.23,s*2.1,1.02)
    rail(g,-.94,s*2.1,.4,s*2.1,1.02)
    rail(g,.4,s*.61,.4,s*2.1,1.02)
  }
  rail(g,-3.6,-2.1,-3.6,2.1,1.02)
  box(g,-1.6,3.95,0,.15,.092,4,iron)
  // Two framed photovoltaic panels following the pitch of the metal roof.
  for(const v of [-1.19,-.44]){
    const tile=(t:number,z:number,l:number,d:number,h:number,col:number)=>
      box(g,-.79+t*Math.cos(.565)+h*.535,3.41-t*Math.sin(.565)+h*.845,v+z,l,.019,d,col,-.565)
    tile(0,0,1.19,.742,.109,cream)
    for(let i=0;i<6;i++)for(let j=0;j<4;j++)tile((i-2.5)*.185,(j-1.5)*.171,.177,.163,.132,0x344e72)
  }
  for(const [u,v,y] of [[-1.63,-1.35,4.93],[-.47,1.28,4.02]]){
    g.post(p(u,2.94,v),p(u,y,v),.027,iron)
    g.post(p(u-.34,y-.09,v),p(u+.34,y-.09,v),.024,cream)
    for(const s of [-1,1])box(g,u+s*.32,y-.08,v,.057,.192,.092,iron)
  }
  for(const u of [-3,-.25]){
    box(g,u,1.61,0,.59,.09,2.45,oak)
    for(const v of [-1,1])box(g,u,1.3,v,.43,.56,.44,0x879492)
    for(let i=0;i<6;i++){
      const v=i*.36-.92
      box(g,u,1.69,v,.32,.073,.24,i%2?cream:iron)
      g.post(p(u,1.72,v),p(u,1.84+i%3*.054,v),.066,[0x438185,0x648ca0,0xad693c][i%3])
      g.rock(p(u,1.87+i%3*.054,v),[.049,.045,.05],cream)
    }
  }
  platform(g,bounds,2.01,0,1.52,1.26,.47)
  steps(g,.48,0,1.02,1.25,0,.47,.94)
  block(bounds,[p(.48,0,-.49),p(1.25,0,-.49),p(1.25,0,.49),p(.48,0,.49)])
  platform(g,bounds,-1.6,-4.69,1.14,4.98,.94)
  platform(g,bounds,.57,-5.99,3.21,1.09,.83)
  for(const u of [-.94,.34,1.96])for(const s of [-1,1])g.post(p(u,-1,-5.99+s*.49),p(u,1.19,-5.99+s*.49),.067,beam)
  g.ring(p(1.29,.91,-6),[.141,.141,.29],cream,[Math.PI/2,0,0])
}

function hides(g:Geometry,bounds?:Boundaries){
  // Main access and the spur under the west observation blind.
  platform(g,bounds,1.12,5.75,14.7,1.14,1)
  platform(g,bounds,-1.6,3.69,1.1,2.98,1.01)
  platform(g,bounds,7.91,7.68,1.12,2.72,.98)
  platform(g,bounds,-5.65,7.33,1.14,2.02,1.02)
  for(const s of [-1,1]){
    rail(g,-1.6+s*.5,2.2,-1.6+s*.5,5.24,1)
    rail(g,7.91+s*.5,6.29,7.91+s*.5,9.01,.98)
    rail(g,-5.65+s*.5,6.25,-5.65+s*.5,8.29,1.02)
  }
  rail(g,-6.17,5.24,-2.1,5.24,1)
  rail(g,-1.1,5.24,8.38,5.24,1)
  rail(g,-5.15,6.25,7.41,6.25,1)
  steps(g,7.91,9,.98,7.91,9.94,.44,.98)
  block(bounds,[p(7.36,0,9),p(8.46,0,9),p(8.46,0,9.94),p(7.36,0,9.94)])
  platform(g,bounds,-6.98,3.96,2.41,2.47,1.01)
  // Life jacket rack beside the launch.
  for(const s of [-1,1]){
    box(g,-6.46,1.72,3.94+s*.62,.08,1.46,.08,beam)
    box(g,-6.46+s*.23,2.5,3.94,.55,.074,1.56,oak,-s*.47)
  }
  box(g,-6.46,1.29,3.94,.45,.12,1.38,beam)
  for(let i=0;i<4;i++){
    box(g,-6.41,1.66,3.49+i*.3,.24,.54,.24,0xe77332)
    box(g,-6.41,1.6,3.49+i*.3,.26,.073,.25,dark)
  }
  for(const [u,v,y] of [[-5.26,9.34,2.63],[-4.29,-9.21,3.66]]){
    const high=v<0
    platform(g,bounds,u,v,1.83,1.95,y)
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        box(g,u+s*.69,y/2+.49,v+t*.73,.138,y+2.27,.138,beam)
        g.post(p(u+s*.7,.41,v+t*.71),p(u-s*.7,y-.17,v+t*.71),.067,beam)
        g.post(p(u+s*.7,.41,v+t*.71),p(u+s*.7,y-.17,v-t*.71),.067,beam)
      }
      for(let i=-5;i<=5;i++){
        if(s<0||!high)box(g,u+s*.69,y+.31,v+i*.131,.079,.63,.124,planks[(i+5)%4])
        if(high||s>0||Math.abs(i)>3)box(g,u+i*.129,y+.31,v+s*.73,.12,.63,.079,planks[(i+6)%4])
        if(!high&&s>0)box(g,u+i*.129,y+1.35,v+s*.73,.12,.51,.079,oak)
      }
      if(high||s>0)box(g,u,y+.66,v+s*.73,1.52,.081,.116,beam)
      if(!high){
        for(let i=0;i<10;i++)box(g,u+s*.46,y+1.74,v+(i-4.5)*.193,1.08,.084,.188,planks[i%4],-s*.51)
        for(let i=-5;i<=5;i++)box(g,u+s*.69,y+1.35,v+i*.131,.079,.42,.124,planks[(i+5)%4])
        box(g,u+s*.69,y+.65,v,.1,.075,1.51,beam)
        g.face(oak,p(u-.82,y+1.52,v+s*.76),p(u+.82,y+1.52,v+s*.76),p(u,y+1.98,v+s*.76))
      }
    }
    if(high){
      block(bounds,[p(u+.89,0,v-.39),p(-2.43,0,v-.39),p(-2.43,0,v+.39),p(u+.89,0,v+.39)])
      block(bounds,[p(-2.38,0,v+.48),p(-1.6,0,v+.48),p(-1.6,0,-6.82),p(-2.38,0,-6.82)])
      for(let i=0;i<10;i++)box(g,u-.754+i*.168,y+1.58,v,.166,.083,1.87,planks[i%4])
      g.post(p(u+.25,y,v),p(u+.25,y+1.02,v),.039,iron)
      g.post(p(u-.17,y+.86,v+.23),p(u+.68,y+1.18,v-.18),.066,iron)
      platform(g,bounds,-1.99,v,.9,.99,2.17)
      steps(g,u+.89,v,y,-2.43,v,2.17,.72)
      steps(g,-1.99,v+.48,2.17,-1.99,-6.82,.94,.73)
    }else steps(g,u,8.39,y,u,6.49,1.03,.77)
  }
}

function mangrove(g:Geometry,bounds:Boundaries|undefined,x:number,z:number,size:number){
  const phase=x*2+z
  const q=(u:number,y:number,v:number):Point=>[x+u*size,y*size,z+v*size]
  const line=(a:Point,b:Point,r:number)=>g.post(a,b,r*size,0x644833)
  bounds?.circle(origin.x+x,origin.z+z,1.28*size)
  const fork=q(.16,2.61,-.12)
  line(q(0,1.37,0),q(-.12,2.03,.06),.174)
  line(q(-.12,2.03,.06),fork,.143)
  for(let i=0;i<10;i++){
    const a=i*tau/10+phase,r=1.19+.23*Math.sin(i*7+phase)
    const root=(t:number,h:number)=>q(r*t*Math.cos(a+.3*t),h,r*t*Math.sin(a+.3*t))
    const bend=root(.61,1.22+.21*Math.sin(i)),knee=root(.91,.64)
    line(root(0,1.62),bend,.092)
    line(bend,knee,.076)
    line(knee,root(1,-.61),.057)
    if(i%2===0){
      const split=q(.68*Math.cos(a-.26),.69,.68*Math.sin(a-.26))
      line(bend,split,.057)
      line(split,q(.87*Math.cos(a-.41),-.53,.87*Math.sin(a-.41)),.042)
    }
  }
  const colors=[0x58742f,0x75933b,0x93ab48,0x526933,0x809e40,0xa2b74b]
  for(let i=0;i<6;i++){
    const a=i*2.4+phase,r=i===5 ? .16 : 1.02+.22*Math.sin(i+phase)
    const u=r*Math.cos(a),v=r*Math.sin(a),y=i===5?4.15:3.55+.46*Math.sin(a*3)
    const b=q(u*.72,2.94+.27*Math.sin(a),v*.72)
    line(fork,b,.094)
    line(b,q(u,y,v),.074)
    const radius=i===5?1.04:.69+.13*Math.cos(phase+i)
    // Separate polygons above and below the broadest part of each leafy crown.
    const ring=(j:number,l:number)=>{
      const t=j*tau/7+a+.36*l,d=radius*(l===0?1:.69)*(.94+.092*Math.sin(j*9+l))
      return q(u+d*Math.cos(t),y+radius*(l*.56+.088*Math.cos(j*7)),v+d*Math.sin(t))
    }
    for(let j=0;j<7;j++){
      for(const s of [-1,1]){
        const tint=colors[Math.max(0,Math.min(5,i+(s<0?-2:0)))]
        g.face(tint,ring(j,0),ring(j+1,0),ring(j+1,s),ring(j,s))
        g.face(tint,ring(j,s),ring(j+1,s),q(u,y+s*radius*.87,v))
      }
    }
    if(i%2===0){
      const vine=(t:number)=>q(u+.31*Math.sin(t*Math.PI*2),y-.33-.84*Math.sin(t*Math.PI),v+.25*t)
      for(let j=0;j<8;j++)line(vine(j/8),vine((j+1)/8),.012)
      line(q(u+.22,y,v),q(u+.25,y-1.63,v),.012)
    }
  }
}

function wetlands(g:Geometry,bounds?:Boundaries){
  for(const [x,z,r] of [[-12.68,.76,1.11],[-10.72,-1.61,.73],[-9.18,-4.43,.97],
    [-3.69,-8.54,1.16],[-1.65,-8.54,.72],[.02,-12.31,1.21],[1.49,-11.68,.79],
    [7.49,-4.87,1.08],[10.41,2.33,.85],[12.89,-.26,1.12],[3.46,11.02,.91],[-1.94,12.98,.61]])
    mangrove(g,bounds,x,z,r)
  for(const [x,z,h] of [[-13.51,.53,.38],[-10.74,-2.2,.44],[-6.58,-2,.32],[-5,-9,.31],
    [-2,-10,.44],[.58,-10,.44],[2,-8.64,.44],[5.61,-8.93,.44],[2.5,-5.94,0],
    [11.79,-.21,.44],[10.46,.44,.33],[12.5,1.06,.4],[8,2.91,.09],[6.4,3.32,.21],
    [8.38,6.55,0],[10.76,4.1,0],[-6.12,5.71,.44],[-7.78,6.82,.31],[-7.51,7.84,0],
    [-9.52,4.85,0],[-2.96,12.27,0],[1.2,13.61,.35],[-1.35,13.6,.37],[5.21,9.8,0]]){
    for(let i=0;i<21;i++){
      const a=i*2.4,l=.41+.53*Math.sin(i*1.74)**2
      const q=(d:number,y:number,s:number):Point=>[x+d*Math.sin(a)+s*Math.cos(a),h+y,z+d*Math.cos(a)-s*Math.sin(a)]
      const color=[0x688438,0x858e39,0xb4b54c][i%3]
      g.face(color,q(.13,-.22,-.054),q(.13,-.22,.054),q(.31,l*.56,.037),q(.31,l*.56,-.037))
      g.face(color,q(.31,l*.56,-.037),q(.31,l*.56,.037),q(.56,l*.78,0))
      if(i%9===0){
        g.post(q(.08,-.2,0),q(.23,l,0),.016,0x73833b)
        g.post(q(.23,l,0),q(.27,l+.19,0),.038,0x784928)
      }
    }
  }
  for(const [x,z] of [[-4.92,6.3],[4.22,-6.6],[9.87,-.36],[-4,-7.7],[3.97,5.12],[-7,7.66],[8.3,5.4]]){
    for(let i=0;i<5;i++)g.rock([x+.23*i,.03,z+.24*Math.sin(i)],[.27,.145,.236],i%2?0x867967:0xafa080)
  }
}

function sign(g:Geometry){
  for(const s of [-1,1])g.box([s*.79,.96,13.57],[.157,1.45,.16],beam)
  for(const [row,title] of ['MANGROVE','SANCTUARY'].entries()){
    const h=1.73-row*.49
    g.beveledBox([0,h,13.68],[2.18,.49,.14],row?beam:0x865c39)
    const letters:typeof glyphs={...glyphs,
      G:[[.68,.82,.54,1,.14,1,0,.8,0,.19,.16,0,.7,0,.7,.48,.37,.48]],
      O:[[.16,0,0,.19,0,.8,.16,1,.54,1,.7,.8,.7,.19,.54,0,.16,0]],
      V:[[0,1,.35,0,.7,1]],C:[[.7,.82,.53,1,.17,1,0,.79,0,.2,.17,0,.53,0,.7,.18]],
      S:[[.7,.82,.55,1,.16,1,0,.82,.09,.61,.61,.4,.7,.19,.53,0,.16,0,0,.18]],
    }
    for(let i=0;i<title.length;i++)for(const line of letters[title[i]]??[]){
      const q=(j:number):Point=>[(i+.15-title.length/2+line[j])*.21,h-.139+.278*line[j+1],13.761]
      for(let j=2;j<line.length;j+=2)g.post(q(j-2),q(j),.014,cream)
    }
  }
  for(const [x,z] of [[1.67,13.25],[5.53,-6.84]]){
    g.post([x,.1,z],[x,1.65,z],.064,beam)
    g.box([x,1.31,z],[.83,.32,.1],oak,[0,-.28,0])
    g.post([x-.21,1.31,z],[x+.23,1.31,z+.13],.021,cream)
    for(const s of [-1,1])g.post([x+.23,1.31,z+.13],[x+.11,1.31+s*.08,z+.1],.022,cream)
  }
}

function wildlife(site:Group,g:Geometry,animate:Motion[]){
  // Scutes follow a widening snout and body, tapering into a curved tail.
  const croc=(t:number,y:number,w:number):Point=>[6.82+t*.87+w*.49,.46+y,4.46-t*.49+w*.87+.18*t*t]
  const sections=[[-1.49,.094,.09],[-1.1,.16,.13],[-.89,.217,.21],[-.67,.172,.18],
    [-.38,.277,.27],[.09,.286,.273],[.48,.194,.21],[.81,.125,.153],[1.18,.074,.116],[1.53,.012,.028]]
  for(let i=1;i<sections.length;i++){
    const [a,w,h]=sections[i-1],[b,W,H]=sections[i]
    for(const s of [-1,1]){
      g.face(0x697138,croc(a,h,0),croc(b,H,0),croc(b,H*.63,W*s),croc(a,h*.63,w*s))
      g.face(0x49532c,croc(a,0,w*s),croc(b,0,W*s),croc(b,H*.63,W*s),croc(a,h*.63,w*s))
      for(let j=0;j<3;j++)g.rock(croc(a+(b-a)*j/3,h*.93,w*s*.31),[.056,.052,.041],0x556032)
    }
  }
  for(const s of [-1,1]){
    g.rock(croc(-.91,.203,.128*s),[.047,.049,.039],dark)
    for(const t of [-.5,.41]){
      g.post(croc(t,.15,.16*s),croc(t+.105,.112,.392*s),.077,0x636834)
      g.post(croc(t+.105,.112,.392*s),croc(t-.046,.026,.448*s),.058,0x626539)
      for(let i=-1;i<=1;i++)g.post(croc(t-.046,.026,.448*s),croc(t-.16,.016,.448*s+i*.047),.016,dark)
    }
  }
  for(const [x,z,s,h] of [[-8,2.86,1,0],[-.24,1.81,-1,0],[4.56,2.39,1,0],[1.48,-7.92,-1,.43]]){
    for(const i of [-1,1])g.post([x+i*.044,h-.11,z],[x+i*.044,h+.43,z],.014,dark)
    g.rock([x,h+.48,z],[.24,.127,.107],0xe5e4d9,[0,.21,s*.14])
    g.rock([x-.06*s,h+.51,z+.058],[.174,.105,.079],0xb7bbb9)
    const neck:Point[]=[[x+.12*s,h+.49,z],[x+.21*s,h+.619,z],[x+.14*s,h+.747,z],[x+.18*s,h+.861,z]]
    for(let i=1;i<neck.length;i++)g.post(neck[i-1],neck[i],.042,cream)
    g.rock(neck[3],[.087,.066,.063],cream)
    g.rock([x+.212*s,h+.88,z+.056],[.013,.013,.013],dark)
    g.post([x+.23*s,h+.86,z],[x+.43*s,h+.824,z],.018,0xc18a3c)
  }
  for(const [x,z] of [[-7.48,3.2],[-3.48,10.92],[5.33,9.42],[9.89,4.67],[2.71,12.19]]){
    const pads=new Geometry()
    for(let i=0;i<10;i++){
      const a=i*2.4,u=.076*i*Math.sin(a),v=.066*i*Math.cos(a)
      pads.rock([u,.021,v],[.204,.026,.154],i%2?0x77943e:0x9dae45,[0,a,0])
      if(i%7===0){
        for(let j=0;j<9;j++){
          const b=tau*j/9
          pads.rock([u+.094*Math.sin(b),.09,v+.094*Math.cos(b)],[.038,.038,.107],j%2?cream:0xffced3,[-.33,b,0])
        }
        pads.rock([u,.111,v],[.058,.062,.058],0xffc33b)
      }
    }
    const flowers=pads.build('Water lilies',true)
    site.add(flowers)
    flowers.position.set(x,0,z)
    animate.push((t,wave)=>{flowers.position.y=(wave?.(origin.x+x,origin.z+z)??0)+.016*Math.cos(t+x)})
  }
}

function boats(site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  for(const [x,z,a,length,width,type] of [
    [-5.49,-6.12,.91,2.36,.53,0],[7.31,-1.68,-.87,2.53,.56,0],[-4.23,8.19,-.84,2.54,.56,0],
    [4.26,-2.5,.89,2.7,.69,1],[2.98,1.76,-.8,2.86,.98,2],
  ]){
    const boat=new Geometry(),motor=type===2, kayak=type===0
    const color=motor?0xe7e5d9:kayak?0xc38543:beam
    const hull=(i:number,s:number,y:number):Point=>{
      const v=i/10-.5
      const w=motor?1-Math.pow(Math.max(0,v*2),4)*.79:1-v*v*3.98
      return [s*w*width*.5,y+(motor ? .049 : .14)*v*v*4,length*v]
    }
    const rim=motor ? .36 : .21
    for(let i=0;i<10;i++){
      for(const s of [-1,1]){
        boat.face(color,hull(i,s,rim),hull(i+1,s,rim),hull(i+1,s*.72,-.15),hull(i,s*.72,-.15))
        boat.post(hull(i,s,rim),hull(i+1,s,rim),.026,motor?iron:oak)
      }
      const floor=kayak ? .204 : .084
      boat.face(kayak?oak:iron,hull(i,-1,floor),hull(i,1,floor),hull(i+1,1,floor),hull(i+1,-1,floor))
    }
    if(motor){
      boat.box([0,.172,-1.414],[width,.421,.05],color)
      boat.beveledBox([0,.438,-1.56],[.36,.42,.36],iron)
      boat.box([0,.51,-.28],[.42,.5,.41],0xb2b7ae)
      boat.box([0,.81,-.24],[.46,.17,.059],0x7d9b9f)
      boat.ring([0,.72,-.49],[.13,.13,.13],dark,[.37,0,0])
    }
    if(!kayak)for(const v of [-.82,.69])boat.box([0,rim-.055,v],[width*.74,.081,.22],motor?0xc6c4bc:oak)
    if(kayak){
      boat.rock([0,.228,-.1],[.179,.054,.32],dark)
      boat.rock([0,.425,-.16],[.125,.196,.103],0x5b6246)
      boat.rock([0,.647,-.15],[.079,.105,.08],0xb48057)
      boat.rock([0,.711,-.15],[.127,.058,.125],cream)
      for(const s of [-1,1]){
        boat.post([s*.098,.531,-.16],[s*.173,.474+s*.048,.062],.038,0xae7855)
        boat.rock([s*.74,.474+s*.204,.062],[.166,.035,.072],beam,[0,0,.27])
      }
      boat.post([-.76,.265,.062],[.76,.683,.062],.019,dark)
    }
    const craft=boat.build(motor?'Field skiff':kayak?'Paddler':'Dugout canoe',true)
    craft.position.set(x,0,z)
    craft.rotation.set(0,a,0,'YXZ')
    site.add(craft)
    block(bounds,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t]):Point=>[
      x+(s*width*Math.cos(a)+t*length*Math.sin(a))/2,0,z+(t*length*Math.cos(a)-s*width*Math.sin(a))/2]))
    animate.push((t,wave)=>{
      craft.position.y=wave?.(origin.x+x,origin.z+z)??0
      craft.rotation.z=.034*Math.sin(t*1.7+x)
      craft.rotation.x=.019*Math.cos(t*1.4+z)
    })
  }
}

export function mangroveSanctuary(site:Group,g:Geometry,bounds:Boundaries|undefined,animate:Motion[]){
  wetlands(g,bounds)
  hides(g,bounds)
  surveyLab(g,bounds)
  sign(g)
  wildlife(site,g,animate)
  boats(site,bounds,animate)
}
