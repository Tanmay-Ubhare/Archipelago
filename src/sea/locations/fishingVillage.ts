import type { Group } from 'three'
import { Geometry, type Point } from '../terrain/geometry'
import { explorationSites } from '../world/geography'
import type { Boundaries } from '../navigation/collisions'
import { glyphs } from './home/homeVillage'

const deck=1.29, oak=0x88512f, dark=0x593820, rope=0xc8ad7a, iron=0x333c3d
const cream=0xffedcc, wall=0xe8cc9e, blue=0x396f96, red=0xca4831, glass=0x364c55
const plank=[0xb87f49,0xb47a46,0xc68e56,0xad7546,0xc28c5a]
const tile=[0xae472d,0xc75b38,0xcd6842,0xb95134,0xdd794c]
const tau=Math.PI*2
type VillageMotion=(t:number,heightAt?:(x:number,z:number)=>number)=>void

function platform(g:Geometry,x:number,z:number,w:number,d:number,y=deck){
  const split=w>d,span=split?w:d,width=split?d:w
  const p=(u:number,h:number,v:number):Point=>split?[x+u,h,z+v]:[x+v,h,z+u]
  const n=Math.ceil(span/.32)
  for(let i=0;i<n;i++){
    const u=span*((i+.5)/n-.5),size=span/n-.014
    g.box(p(u,y-.104,0),split?[size,.208,width]:[width,.208,size],plank[(i*13+Math.floor(i/4))%5])
    for(const s of [-1,1])g.post(p(u,y-.014,s*(width/2-.32)),p(u,y+.009,s*(width/2-.32)),.024,iron)
  }
  const bays=Math.ceil(span/2.47)
  for(const s of [-1,1]){
    const v=s*(width/2-.13)
    g.box(p(0,y-.34,v),split?[span,.29,.22]:[.22,.29,span],dark)
    for(let i=0;i<=bays;i++){
      const u=(span-.26)*(i/bays-.5)
      const edge=x+u
      const high=width<4||y>deck||(split&&s>0&&Math.abs(edge+4.5)>1.36&&Math.abs(edge-7.56)>1.36)
      g.post(p(u,-1,v),p(u,y+(high ? .66 : -.04),v),.135,oak)
      if(y>deck&&i<bays)g.post(p(u,.53,v),p(u+(span-.26)/bays,y-.35,v),.091,oak)
    }
  }
}

function roof(g:Geometry,x:number,y:number,z:number,w:number,d:number,shingles=false){
  const rise=w*.322, slope=Math.atan2(rise,w*.5)
  const count=Math.ceil(d/(shingles ? .66 : .47)),rows=shingles?5:6
  const palette=shingles?plank:tile
  for(const s of [-1,1]){
    const v=z+s*(d/2-.33)
    g.face(wall,[x-w*.455,y-.09,v],[x+w*.455,y-.09,v],[x,y+rise,v])
    g.box([x+s*w*.25,y+rise*.5,z],[Math.hypot(w/2,rise),.14,d],dark,[0,0,-s*slope])
    for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
      const t=(j+.5)/rows,span=Math.hypot(w*.5,rise)/rows
      const tint=palette[(i*i+3*j+i*j+1)%5]
      g.box([x+s*t*w/2,y+rise*(1-t)+.117,z+((i+.5)/count-.5)*d],
        [span+.052,.116,d/count-.012],tint,[0,0,-s*(slope-.074)])
    }
    for(const k of [-1,1])g.post([x,y+rise+.11,z+k*d*.5],[x+s*w*.5,y+.05,z+k*d*.5],.091,shingles?oak:red)
  }
  for(let j=0;j<count;j++)g.post([x,y+rise+.16,z-d/2+j*d/count],
    [x,y+rise+.16,z-d/2+(j+1)*d/count],.115,palette[j%5])
}

// Doors, shutters and market gear are built facing the water, then turned onto the side wall.
function facade(site:Group,x:number,y:number,z:number,angle:number,draw:(g:Geometry)=>void){
  const g=new Geometry()
  draw(g)
  const group=g.build('Market frontage',true)
  group.rotation.y=angle
  group.position.set(x,y,z)
  site.add(group)
}

function windowBay(g:Geometry,x:number,h:number,shutters=true,w=1.1){
  g.box([x,h,0],[w+.16,1.43,.13],oak)
  g.box([x,h,.084],[w,1.26,.073],glass)
  for(const t of [-1,0,1])g.box([x+t*w*.46,h,.14],[.045,1.27,.049],rope)
  for(const t of [-.25,.25])g.box([x,h+t,.14],[w,.04,.06],rope)
  g.box([x,h-.75,.13],[w+.36,.12,.32],0xb89b72)
  if(shutters)for(const s of [-1,1]){
    const u=x+s*(w*.5+.36)
    g.box([u,h,.081],[.48,1.37,.1],0x845736)
    for(let j=-4;j<=4;j++)g.box([u,h+j*.139,.15],[.41,.096,.077],plank[(j+5)%4],[.28,0,0])
  }
}

function door(g:Geometry,x:number,y=0){
  g.box([x,y+1.27,0],[1.38,2.54,.16],dark)
  for(let i=-3;i<=3;i++)g.box([x+i*.165,y+1.19,.09],[.154,2.38,.09],i%2?0x905a33:0x996740)
  g.post([x+.42,y+1.07,.11],[x+.42,y+1.07,.25],.054,iron)
  g.box([x,y+.08,.24],[1.64,.16,.66],0xac936f)
}

function fish(g:Geometry,x:number,y:number,z:number,length:number,angle:number,vertical=false){
  const p=(u:number,v:number):Point=>vertical?[x+v,y+u,z]:
    [x+u*Math.sin(angle)+v*Math.cos(angle),y,z+u*Math.cos(angle)-v*Math.sin(angle)]
  const l=length
  const a=p(-l*.31,0),b=p(l*.48,0)
  g.rock(p(.06*l,0),vertical?[l*.119,l*.43,l*.084]:[l*.105,l*.091,l*.42],
    angle>1?0x788f96:0x9db1ae,vertical?[0,0,.03]:[0,angle,0])
  g.face(0x516774,a,p(-l*.51,-l*.13),p(-l*.51,l*.13))
  g.post(p(.32*l,-l*.069),b,.028,0xdbd7b8)
  const eye=p(.34*l,0)
  eye[vertical?2:1]+=.061
  g.rock(eye,[.027,.027,.027],iron)
}

function fishTray(g:Geometry,x:number,y:number,z:number,width:number){
  g.box([x,y,z],[width,.12,.97],dark)
  for(const s of [-1,1]){
    g.box([x+s*width*.49,y+.12,z],[.077,.29,1.01],plank[0])
    g.box([x,y+.12,z+s*.47],[width,.26,.077],oak)
  }
  const n=Math.floor(width/.232)
  for(let j=0;j<n;j++)fish(g,x+width*((j+.5)/n-.5),y+.21,z,.79,j%2 ? .16 : 3.27)
}

function awning(g:Geometry,w:number,tint:number,run:number){
  const n=13
  for(let i=0;i<n;i++){
    const a=w*(i/n-.5),b=a+w/n
    const p=(u:number,t:number):Point=>[u,3.28-.71*t-.14*Math.sin(t*Math.PI),run*t]
    const color=i%2?cream:tint
    for(let j=0;j<6;j++)g.face(color,p(a,j/6),p(b,j/6),p(b,(j+1)/6),p(a,(j+1)/6))
    g.face(color,p(a,1),p(b,1),[b,2.31,run+.025],[a,2.31,run+.025])
    g.face(color,[a,2.31,run+.025],[b,2.31,run+.025],[(a+b)/2,2.23,run+.041])
  }
  for(const s of [-1,1]){
    const u=s*(w*.5-.14)
    g.post([u,0,run-.13],[u,2.59,run-.13],.082,oak)
    g.post([u,2.51,run-.13],[u,3.18,.02],.071,dark)
    g.box([u*.93,.47,run-.68],[.14,.94,.79],oak)
  }
  g.box([0,.84,run-.7],[w-.37,.16,1.1],oak)
  for(const s of [-1,1])fishTray(g,s*w*.223,.98,run-.69,w*.407)
}

function railing(g:Geometry,x:number,z:number,xx:number,zz:number,y:number){
  const n=Math.ceil(Math.hypot(xx-x,zz-z)/.42)
  for(let j=0;j<=n;j++){
    const u=x+(xx-x)*j/n,v=z+(zz-z)*j/n
    g.box([u,y+.49,v],[.082,.98,.082],oak)
  }
  g.post([x,y+.97,z],[xx,y+.97,zz],.078,oak)
}

function shops(site:Group,g:Geometry){
  // Single-storey corner fish hall. Both elevations sell directly to the pier.
  g.box([-5.02,deck+1.84,-2.04],[4.8,3.68,5.66],wall)
  roof(g,-5.02,deck+3.61,-2.04,5.61,6.32)
  facade(site,-5.02,deck,.8,0,f=>{
    door(f,0)
    windowBay(f,0,4.12,false,.63)
    awning(f,4.55,0xe1a442,1.65)
  })
  facade(site,-2.61,deck,-2.04,Math.PI/2,f=>{
    for(const s of [-1,1])windowBay(f,1.19*s,1.74,false,1.38)
    awning(f,5.35,blue,1.9)
  })

  // The taller rear house steps back to leave a lane between the stalls.
  g.box([-.67,deck+3.51,-6.89],[5.08,7.02,4.85],0xe2c598)
  roof(g,-.67,deck+6.94,-6.89,5.86,5.51,true)
  facade(site,-.67,deck,-4.45,0,f=>{
    door(f,.72)
    windowBay(f,-1.17,5.23,false)
    windowBay(f,.94,5.23,false,.84)
    f.box([0,7.4,.03],[.83,.91,.17],oak)
    f.box([0,7.4,.14],[.61,.68,.084],glass)
    f.box([0,3.43,0],[5.33,.2,.34],oak)
  })
  facade(site,1.88,deck,-6.9,Math.PI/2,f=>{
    door(f,1.08,3.58)
    windowBay(f,-1.08,5.11,true,.9)
    f.box([0,3.48,.67],[4.85,.21,1.64],oak)
    railing(f,-2.36,1.44,2.36,1.44,3.59)
    for(const s of [-1,1]){
      railing(f,s*2.36,0,s*2.36,1.44,3.59)
      f.post([s*1.81,2.48,0],[s*1.81,3.41,1.32],.094,oak)
    }
  })

  // Red canopy beneath projecting shuttered rooms. The ridge runs across the quay.
  g.box([5.01,deck+1.68,-1.62],[5.22,3.36,4.32],wall)
  g.box([5.01,deck+5.05,-1.62],[5.61,3.37,4.77],cream)
  g.box([5.01,deck+3.38,-1.62],[5.75,.21,4.87],oak)
  facade(site,5.01,deck,-1.62,Math.PI/2,f=>roof(f,0,6.65,0,5.56,6.24))
  facade(site,5.01,deck,.55,0,f=>{
    for(const s of [-1,1]){
      windowBay(f,s*1.27,1.78,false,1.52)
    }
    awning(f,5.3,red,1.86)
  })
  facade(site,5.01,deck,.781,0,f=>{
    for(const s of [-1,1])windowBay(f,s*1.27,5.12,true)
  })
  facade(site,7.83,deck,-1.62,Math.PI/2,f=>{
    door(f,1.16)
    for(const s of [-1,1])windowBay(f,s*1.08,5.08,false,.9)
    f.box([0,7.12,.04],[.79,.78,.14],oak)
    f.box([0,7.12,.13],[.61,.62,.078],glass)
    for(let i=-6;i<=6;i++)f.box([i*.369,3.14,1.67],[.36,.119,3.57],plank[(i+6)%4],[.255,0,0])
    for(const s of [-1,1]){
      f.post([s*2.18,0,3.31],[s*2.18,2.79,3.31],.095,oak)
      f.post([s*2.18,2.63,3.31],[s*2.18,3.57,.04],.091,dark)
    }
  })

  // Planked net loft on diagonal braces behind the two main stalls.
  const y=3.58
  platform(g,7.31,-8.21,6.34,5.98,y)
  g.box([6.82,y+1.61,-8.52],[4.51,3.22,4.34],dark)
  for(let i=-8;i<=8;i++){
    g.box([6.82+i*.264,y+1.62,-6.32],[.25,3.24,.096],plank[(i+8)%5])
    g.box([9.09,y+1.62,-8.52+i*.253],[.09,3.24,.239],plank[(i+9)%4])
  }
  roof(g,6.82,y+3.19,-8.52,5.19,5.02)
  facade(site,6.82,y,-6.23,0,f=>door(f,0))
  facade(site,9.17,y,-8.52,Math.PI/2,f=>windowBay(f,0,1.74,false))
  railing(g,4.23,-5.33,10.37,-5.33,y)
  railing(g,10.37,-5.33,10.37,-11.06,y)
}

function crate(g:Geometry,x:number,z:number,y=deck){
  g.box([x,y+.35,z],[.79,.69,.76],dark)
  for(let i=-2;i<=2;i++){
    g.box([x+i*.153,y+.702,z],[.146,.046,.76],plank[i+2])
    for(const s of [-1,1]){
      g.box([x+i*.153,y+.35,z+s*.39],[.145,.69,.051],plank[i+2])
      g.box([x+s*.4,y+.35,z+i*.153],[.044,.69,.145],plank[i+2])
    }
  }
  for(const s of [-1,1]){
    g.box([x+s*.27,y+.35,z],[.052,.736,.85],iron)
    g.box([x,y+.35,z+s*.27],[.86,.75,.057],oak)
  }
}

function pot(g:Geometry,x:number,z:number,y=deck){
  const p=(a:number,t:number):Point=>[x+Math.cos(a)*(.62-.13*t*t),y+t*.72,z+Math.sin(a)*(.48-.11*t*t)]
  for(let i=0;i<16;i++){
    const a=i*tau/16,b=(i+1)*tau/16
    for(let j=0;j<=5;j++)g.post(p(a,j/5),p(b,j/5),j===5||!j ? .028 : .015,j===5?rope:oak)
    g.post(p(a,0),p(b,1),.022,rope)
    g.post(p(a,1),[x+.19*Math.cos(a),y+.72,z+.19*Math.sin(a)],.016,rope)
  }
  g.ring([x,y+.73,z],[.21,.21,.16],dark,[Math.PI/2,0,0])
}

// Cross the mesh in both directions along the same sagging surface.
function net(g:Geometry,a:Point,b:Point,drop:number,sag:number){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/.184)
  const p=(i:number,j:number):Point=>{
    const t=i/n,s=j/7,bow=Math.sin(t*Math.PI)
    return [a[0]+(b[0]-a[0])*t+.14*s*bow,a[1]+(b[1]-a[1])*t-bow*sag-drop*s*(.31+.69*bow),
      a[2]+(b[2]-a[2])*t+.22*bow*s]
  }
  for(let i=0;i<n;i++){
    g.post(p(i,0),p(i+1,0),.029,rope)
    for(let j=0;j<7;j++){
      g.post(p(i,j),p(i+1,j+1),.011,0xb19f75)
      g.post(p(i+1,j),p(i,j+1),.011,0x907e5a)
    }
  }
}

function worker(g:Geometry,x:number,z:number,shirt:number,cap:number){
  for(const s of [-1,1]){
    g.post([x+s*.153,deck+.09,z+s*.1],[x+s*.079,deck+.85,z],.086,iron)
    g.box([x+s*.153,deck+.067,z+.065+s*.1],[.18,.135,.32],dark)
    g.post([x+s*.216,deck+1.27,z],[x+s*.28,deck+.96,z+.13],.086,shirt)
    g.post([x+s*.28,deck+.96,z+.13],[x+s*.18,deck+.86,z+.34],.062,0xb37550)
  }
  g.beveledBox([x,deck+1.05,z],[.444,.59,.31],shirt)
  g.post([x,deck+1.33,z],[x,deck+1.61,z],.147,0xc48454)
  g.post([x,deck+1.59,z],[x,deck+1.72,z],.183,cap)
  g.box([x,deck+1.6,z+.165],[.29,.047,.16],cap)
}

function gear(g:Geometry){
  for(const [x,z] of [[-9.88,3.65],[-8.57,3.58],[-7.17,3.69],[-5.31,14.85],[2.2,4.03],[6,4.13],[10.59,2.39]])pot(g,x,z)
  for(const x of [-9.81,-8.53])pot(g,x,3.63,deck+.75)
  for(const [x,z] of [[-8.79,1.68],[-9.75,1.63],[-2.17,4],[10.65,1.03],[10.68,-.13],[6.91,13.59],[9.71,-2.61]])crate(g,x,z)
  for(const [x,z] of [[8.13,1.33],[8.99,1.21],[10.76,-3.45],[8.63,-2.68]]){
    g.post([x,deck,z],[x,deck+1.09,z],.41,oak)
    for(let i=0;i<14;i++){
      const a=i*tau/14
      g.post([x+.38*Math.sin(a),deck,z+.38*Math.cos(a)],[x+.38*Math.sin(a),deck+1.09,z+.38*Math.cos(a)],.075,plank[i%4])
    }
    for(const h of [.11,.54,.97])g.post([x,deck+h,z],[x,deck+h+.064,z],.468,iron)
  }
  // A seine drying on the red awning shop's tiled slope.
  const patch=(i:number,j:number):Point=>[4.53+i*.122,deck+8.57-(.72+j*.13)*.644,-.9+j*.13]
  for(let i=0;i<=8;i++){
    g.post(patch(i,0),patch(i,8),.019,rope)
    g.post(patch(0,i),patch(8,i),.019,rope)
  }
  for(let i=0;i<4;i++)fish(g,9.56,deck+3.34,-2.97+i*.71,.89,i%2?1.37:.89)
  // Nets gathered around the hands of the two people mending them.
  net(g,[2.62,deck+.89,3.34],[3.68,deck+.72,3.59],.51,.12)
  net(g,[-4.68,deck+.88,14.06],[-3.79,deck+.75,14.45],.47,.16)
  // A line of drying mullet above the baskets at the west end.
  for(const z of [-1.82,1.29]){
    g.post([-10.34,deck,z],[-10.34,deck+2.88,z],.072,oak)
    g.post([-10.34,deck,z+.49],[-10.34,deck+1.42,z],.049,oak)
  }
  for(let j=0;j<6;j++){
    const z=-1.55+j*.51
    const h=deck+2.76-.19*Math.sin(j*Math.PI/5)
    g.post([-10.34,h,z-.28],[-10.34,h,z+.28],.023,rope)
    g.post([-10.34,h,z],[-10.34,h-.42,z],.015,rope)
    fish(g,-10.34,h-.74,z,1.14+.21*Math.sin(j*4),j%2*2,true)
  }
  for(const x of [-5.65,-3.35]){
    g.post([x,deck,15.91],[x,deck+.88,15.91],.117,oak)
    for(let i=0;i<4;i++)g.ring([x,deck+.67+i*.049,15.91],[.13,.13,.161],rope,[Math.PI/2,0,0])
  }
  net(g,[-5.65,deck+.61,15.91],[-3.35,deck+.61,15.91],1.03,.45)
  for(const z of [-2.93,.54])g.post([11.24,deck,z],[11.24,deck+1.96,z],.082,oak)
  net(g,[11.24,deck+1.85,-2.93],[11.24,deck+1.85,.54],1.03,.61)
  net(g,[.46,deck+.74,4.49],[2.91,deck+.74,4.49],.79,.31)
  for(const [x,z] of [[3.79,3.25],[9.6,3.56],[10.11,2.71],[-4.52,14.31]]){
    for(let j=0;j<6;j++)g.ring([x,deck+.046+j*.042,z],[.69-j*.056,.51-j*.038,.16],rope,[Math.PI/2,0,0])
  }
  for(const x of [-1.82,-1.12])g.post([x,.09,4.74],[x,deck+.13,4.74],.064,oak)
  for(let j=0;j<5;j++)g.box([-1.47,.23+j*.27,4.75],[.84,.075,.14],plank[0])
  worker(g,-4.55,13.73,0x948f53,0xb8a063)
  worker(g,-6.48,2.54,0xb86a45,cream)
  worker(g,2.79,3.02,0x3f705d,0x7e8179)
  worker(g,.72,-1.91,0x42627b,0xb68b4e)
}

function sandbar(site:Group,g:Geometry){
  const board=new Geometry()
  for(const s of [-1,1]){
    board.box([1.46*s,1.68,0],[.21,3.69,.24],oak)
    for(const h of [1.37,3.14])board.post([s*1.72,h,.21],[s*1.72,h,.31],.043,iron)
    g.post([8.43,deck,12.51+s*.83],[9.93,.83,12.51+s*.83],.081,oak)
  }
  for(let i=0;i<5;i++){
    board.beveledBox([0,1.36+i*.454,.16],[4.24,.45,.18],i%2?0x80502e:0x8f5e37)
    g.box([8.77+i*.29,deck-.111*i,12.51],[.328,.135,1.69],plank[i])
  }
  const letters:Record<string,number[][]>={...glyphs,
    F:[[0,0,0,1,.7,1],[0,.54,.52,.54]],I:[[.35,0,.35,1],[.13,1,.57,1],[.13,0,.57,0]],
    S:[[.7,.82,.52,1,.16,1,0,.8,0,.61,.7,.38,.7,.18,.53,0,.16,0,0,.18]],
    G:[[.7,.82,.51,1,.2,1,0,.8,0,.18,.18,0,.7,0,.7,.47,.37,.47]],
    V:[[0,1,.35,0,.7,1]],L:[[0,1,0,0,.7,0]],
  }
  for(const [row,word] of ['FISHING','VILLAGE'].entries()){
    for(let i=0;i<word.length;i++)for(const line of letters[word[i]]){
      const p=(j:number):Point=>[(i-3.35+line[j])*.463,2.35-row*.87+line[j+1]*.61,.283]
      for(let j=2;j<line.length;j+=2)board.post(p(j-2),p(j),.036,cream)
    }
  }
  const sign=board.build('Fishing Village sign',true)
  sign.rotation.y=.69
  sign.position.set(11.83,.79,13.21)
  site.add(sign)
  for(const x of [10.63,13.11]){
    for(let i=0;i<9;i++){
      const a=i*tau/9,u=x+.094*Math.sin(a),z=13.22+.094*Math.cos(a)
      g.face(i%2?0x8da439:0x7b9231,[u-.05,.84,z],[u+.05,.84,z+.06],[u+.22*Math.sin(a),1.16+.11*Math.cos(3*a),z+.22*Math.cos(a)])
    }
  }
  for(const [x,z,r] of [[11.13,10.81,.59],[13.26,11.56,.39],[12.98,12.61,.26]])g.rock([x,.89,z],[r,r*.62,r*.78],0xb1a08b)
  for(const [x,z] of [[13.26,13.17],[10.86,11.76]])for(let i=0;i<5;i++){
    const a=i*tau/5
    g.post([x,.918,z],[x+.232*Math.sin(a),.921,z+.232*Math.cos(a)],.039,0xde7746)
  }
}

function fleet(site:Group,bounds:Boundaries|undefined,animate:VillageMotion[]){
  const {anchor}=explorationSites.fishing
  function boat(x:number,z:number,length:number,width:number,yaw:number,paint:number,rig:'lugger'|'trawler'|'rowing'){
    const g=new Geometry(),trawler=rig==='trawler',rowing=rig==='rowing'
    const h=trawler ? 1.32 : rowing ? .51 : .77, count=14
    const at=(i:number,s:number,t:number):Point=>{
      const f=i/count,beam=width*.5*Math.pow(Math.sin(.24+f*(Math.PI-.26)),.73)
      return [s*beam*(.69+.31*t),t*(h+.21*Math.pow(2*f-1,4)),length*(f-.5)]
    }
    const hull:Point[]=[]
    for(const s of [-1,1]){
      for(let i=0;i<=count;i++){
        const [u,,v]=at(i,s,1)
        const p:Point=[anchor.x-z+u*Math.sin(yaw)-v*Math.cos(yaw),0,anchor.z+x+u*Math.cos(yaw)+v*Math.sin(yaw)]
        if(s===1)hull.push(p)
        else hull.unshift(p)
        if(!i)continue
        for(const [a,b,tint] of [[-.79,.11,rowing?dark:0x913929],[.11,.65,paint],[.65,.84,trawler?cream:paint],[.84,1,trawler?blue:oak]]){
          g.face(tint,at(i-1,s,a),at(i,s,a),at(i,s,b),at(i-1,s,b))
        }
        g.post(at(i-1,s,1),at(i,s,1),trawler ? .093:.056,trawler?iron:plank[2])
        if(s===1){
          const level=trawler ? .76:.26
          g.face(oak,at(i-1,-1,level),at(i-1,1,level),at(i,1,level),at(i,-1,level))
        }
      }
    }
    for(const i of [0,count])g.face(paint,at(i,-1,-.58),at(i,1,-.58),at(i,1,1),at(i,-1,1))
    bounds?.outline(hull,.074)
    if(trawler){
      g.beveledBox([0,1.94,1.11],[1.71,2.06,1.98],cream)
      g.box([0,2.46,1.11],[1.77,.66,2.03],glass)
      for(const s of [-1,1]){
        for(const k of [-1,0,1]){
          g.box([s*.879,2.46,1.11+k*.97],[.092,.74,.094],cream)
          g.box([k*.813,2.46,1.11+s*1.02],[.08,.74,.077],cream)
        }
        for(const v of [-1.62,1.47]){
          const u=s*width*.476
          g.post([u,1.39,v],[u,.73,v],.023,rope)
          g.rock([u,.68,v],[.213,.28,.23],red)
        }
      }
      g.box([0,3.07,1.11],[2.12,.21,2.34],blue)
      g.box([0,3.19,1.11],[1.94,.065,2.12],cream)
      for(const s of [-1,1])g.post([s*.51,3.22,1.47],[s*.51,3.71,1.47],.114,iron)
      crate(g,0,-2.12,1.08)
      pot(g,0,2.83,1.06)
    }else{
      for(const t of [-.24,0,.25])g.box([0,h*.81,t*length],[width*(t ? .73 : .92),.074,.281],plank[2])
      if(!rowing)crate(g,0,-1.13,h*.88)
    }
    if(!rowing){
      const high=trawler?6.98:4.36,heel=trawler?-.71:.48
      const head:Point=[0,high,heel]
      g.post([0,.22,heel],head,trawler ? .084:.055,oak)
      for(const s of [-1,1]){
        g.post([s*width*.445,h,heel],head,.018,rope)
        g.post([0,h+.13,s*length*.476],head,.016,dark)
      }
      g.post([0,high-.58,heel],[0,high-1.66,heel+1.61],.042,oak)
    }
    const model=g.build(trawler?'Blue market trawler':rowing?'Planked rowing boat':'Moored lugger',true)
    model.position.set(x,0,z)
    model.rotation.order='YXZ'
    model.rotation.y=yaw
    site.add(model)
    const wx=anchor.x-z,wz=anchor.z+x,c=Math.cos(yaw),s=Math.sin(yaw)
    animate.push((t,heightAt)=>{
      if(!heightAt)return
      const arm=length*.34
      const bow=heightAt(wx-arm*c,wz+arm*s)
      const stern=heightAt(wx+arm*c,wz-arm*s)
      model.position.y=(bow+stern+heightAt(wx,wz)*2)*.25
      model.rotation.x=Math.atan2(stern-bow,arm*2)*.66
      model.rotation.z=.027*Math.sin(t*1.36+x*.67+z*.38)
    })
  }
  boat(-7.62,11.48,8.26,2.62,.031,0x295375,'trawler')
  boat(-1.86,12.87,5.14,1.77,-.056,cream,'lugger')
  boat(3.16,7.15,4.32,1.54,-1.41,0xe4e8d8,'rowing')
  boat(12.73,5.96,3.11,1.18,-1.31,0xf5e3bf,'rowing')
  boat(13.47,7.68,3.58,1.24,-1.25,0xb77e43,'rowing')
  boat(7.06,17.28,4.16,1.49,.27,0x98683f,'rowing')
}

export function fishingVillage(site:Group,g:Geometry,bounds:Boundaries|undefined,animate:VillageMotion[]){
  // Local +Z points out towards the channel. The two fingers share a continuous apron.
  const {anchor,pier}=explorationSites.fishing
  site.rotation.y=-Math.PI/2
  function pierDeck(west:number,north:number,east:number,south:number){
    bounds?.rectangle(west,north,east,south)
    platform(g,(north+south)*.5-anchor.z,anchor.x-(west+east)*.5,south-north,east-west)
  }
  pierDeck(109.4,-58.03,119.18,-35.52)
  pierDeck(98,-52.78,109.4,-50.22)
  pierDeck(...pier)
  platform(g,-.67,-7.23,5.58,4.1)
  shops(site,g)
  gear(g)
  sandbar(site,g)
  for(const [x,z,u,v] of [[-5.72,9.27,-6.51,9.89],[-5.72,14.03,-6.86,14.31],
    [-3.36,11.43,-2.61,11.95],[-3.36,14.03,-2.46,14.47],[2.71,4.51,1.51,6.77],
    [6.48,8.19,4.89,7.39],[7.37,14.29,6.57,15.62]]){
    const line=(t:number):Point=>[x+t*(u-x),1.62-t*(x<-5 ? .43 : 1.12)-.17*Math.sin(Math.PI*t),z+t*(v-z)]
    for(let i=0;i<7;i++)g.post(line(i/7),line((i+1)/7),.022,rope)
  }
  fleet(site,bounds,animate)
}
