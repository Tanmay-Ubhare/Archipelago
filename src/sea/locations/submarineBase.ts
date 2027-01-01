import type { Group } from 'three'
import type { Boundaries } from '../navigation/collisions'
import { Geometry, type Point } from '../terrain/geometry'
import { landmarks } from '../world/geography'
import { glyphs } from './home/homeVillage'

type Motion=(time:number,heightAt?:(x:number,z:number)=>number)=>void
const origin=landmarks.base.anchor
const tau=Math.PI*2, concrete=0xbdb9ab, edge=0xe0d8c4, steel=0x53606a, zinc=0x929da2
const charcoal=0x343e49, black=0x202931, glass=0x35535f, ochre=0xe7b844, red=0xb04032
const apron=1.04

function block(bounds:Boundaries|undefined,x:number,z:number,w:number,d:number){
  bounds?.rectangle(origin.x+x-w/2,origin.z+z-d/2,origin.x+x+w/2,origin.z+z+d/2)
}

function pine(g:Geometry,x:number,y:number,z:number,h:number){
  g.post([x,y-.18,z],[x,y+h*.81,z],h*.056,0x684d38)
  for(let j=0;j<3;j++){
    const r=h*(.254-.041*j),base=y+h*(.19+.21*j)
    const q=(a:number):Point=>[x+r*Math.cos(a),base,z+r*Math.sin(a)]
    for(let i=0;i<7;i++)g.face([0x455a32,0x59743a,0x6c8846][j],q(i*tau/7),q((i+1)*tau/7),[x,base+h*.43,z])
  }
}

function cliffs(g:Geometry){
  // A stepped rock face backs the dry dock. The two pine shelves sit at different heights.
  for(let i=-6;i<=6;i++){
    const x=i*2.09,h=6.18+.46*Math.sin(i*3.8)-Math.max(0,i)*.28
    g.rock([x,h*.43,-3.44],[2.51,h*.68,2.37],i%2?0x525862:0x63686c,[.09,i,.08])
    g.rock([x,h*.76,-2.33],[1.81,h*.31,1.88],i%3?0x757778:0x62686c,[.08,i*.54,.13])
  }
  for(const s of [-1,1]){
    const y=s<0?6.15:4.64,x=s*8.54
    for(let i=0;i<9;i++){
      const a=i*tau/9
      g.rock([x+3.44*Math.cos(a),y*.39,-1.49+1.84*Math.sin(a)],[2.12,y*.68,1.77],i%2?0x50565d:0x676a6a,[0,a,.06])
    }
    const rim=(i:number,h:number,r:number):Point=>[x+4.39*r*Math.cos(i*tau/11),y+h,-1.56+2.51*r*Math.sin(i*tau/11)]
    for(let i=0;i<11;i++){
      g.face(i%3?0x89934b:0x989f58,[x,y,-1.56],rim(i,0,1),rim(i+1,0,1))
      g.face(i%2?0x67696a:0x807969,rim(i,0,1),rim(i+1,0,1),rim(i+1,-1.46,1.1),rim(i,-1.46,1.1))
    }
    for(const [u,v,h] of [[-2.45,.14,1.52],[-1.34,-.85,1.06],[-.56,.16,1.83],[.72,-1,1.58],[1.08,.37,1.17],[2.78,.15,1.34]]){
      pine(g,x+u,y,-1.56+v,h)
      g.rock([x+u+.31,y,-.89+v],[.28,.17,.2],u<0?0x66733b:0x898678)
    }
    for(let i=0;i<5;i++)g.rock([s*(11.72+.6*Math.cos(i)),.16,7.54+i*1.13],[1.06,.83,.94],0x696c70,[0,i,.09])
  }
}

function bunker(g:Geometry,light:Geometry,bounds?:Boundaries){
  // Open polygonal barrel vault, with a separate inner lining and two recessed seams.
  const outer=[[-4.04,-1],[-4.04,4.02],[-3.13,5.04],[3.13,5.04],[4.04,4.02],[4.04,-1]]
  const inner=[[-3.17,-1],[-3.17,3.53],[-2.51,4.18],[2.51,4.18],[3.17,3.53],[3.17,-1]]
  const q=(i:number,z:number,f:number):Point=>[inner[i][0]*(1-f)+outer[i][0]*f,inner[i][1]*(1-f)+outer[i][1]*f,z]
  for(let i=0;i<5;i++){
    g.face(concrete,q(i,4.08,0),q(i+1,4.08,0),q(i+1,4.08,1),q(i,4.08,1))
    g.face(steel,q(i,-2,0),q(i+1,-2,0),q(i+1,4.08,0),q(i,4.08,0))
    for(let j=0;j<18;j++){
      const a=4.08-j*.34,b=a-.34,seam=j===5||j===11
      const f=seam?1.064:1
      g.face(seam?steel:[0xd3cdbd,0xcac5b9,0xccc7b8][j%3],q(i,a,f),q(i+1,a,f),q(i+1,b,f),q(i,b,f))
      if(seam)for(const z of [a,b])g.face(charcoal,q(i,z,f),q(i+1,z,f),q(i+1,z,1),q(i,z,1))
    }
  }
  for(const z of [.15,2.2])for(const s of [-1,1])for(let i=0;i<18;i++){
    const x=(i-9)*.332
    g.post([x,5.12,z+s*.135],[x+.332,5.12,z+s*.135],.024,charcoal)
    g.post([x,5.12,z+s*.135],[x+.332,5.12,z-s*.135],.014,zinc)
  }
  g.box([0,1.52,-1.88],[6.42,5.45,.22],0x182027)
  g.box([0,4.03,3.76],[5.44,.34,.25],charcoal)
  for(let i=-6;i<=6;i++)g.box([i*.407,4,3.897],[.32,.19,.024],black)
  for(const s of [-1,1]){
    g.box([s*2.51,.02,1.19],[1.29,1.69,5.58],0x787a78)
    for(const z of [-.68,1.06,2.81]){
      g.box([s*3.01,2.18,z],[.15,.29,.31],charcoal)
      light.box([s*2.917,2.16,z],[.05,.18,.25],0xffd188)
      for(const d of [-.14,.14])g.post([s*1.86,-.52,z+d],[s*1.86,1.07,z+d],.022,ochre)
      for(let i=0;i<7;i++)g.post([s*1.86,.07+i*.145,z-.14],[s*1.86,.07+i*.145,z+.14],.021,ochre)
    }
  }
  block(bounds,0,1.13,8.08,5.9)
}

function submarine(site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  const g=new Geometry()
  // Sections run from the dark tunnel to the exposed tapered end of the hull.
  const profile=[[.24,.56],[2.4,.84],[4.68,.92],[7.12,.96],[9.12,.94],[11.26,.84],
    [12.81,.69],[14.17,.44],[15.11,.23],[15.52,.046]]
  const q=(j:number,i:number):Point=>{
    const [z,r]=profile[j],a=i*tau/16
    return [r*Math.sin(a),.057+r*Math.cos(a),z]
  }
  for(let j=1;j<profile.length;j++)for(let i=0;i<16;i++){
    const deck=i<2||i>=14
    const col=deck?(j%2?0x595f64:0x62696e):i===2||i===13?0x798184:0x414950
    g.face(col,q(j-1,i),q(j,i),q(j,i+1),q(j-1,i+1))
    if(deck)g.post(q(j,i),q(j,i+1),.012,charcoal)
  }
  g.beveledBox([0,1.39,8.02],[.58,1.23,1.72],steel)
  g.box([0,2.02,8.02],[.61,.092,1.75],charcoal)
  g.box([0,1.43,7.73],[2.13,.081,.48],zinc)
  for(const [z,h] of [[7.48,.91],[7.81,1.12],[8.11,.71],[8.53,.53]]){
    g.post([0,2.03,z],[0,2.03+h,z],.038,zinc)
    g.post([0,2+h,z],[0,2.04+h,z],.055,black)
  }
  for(const s of [-1,1]){
    g.box([s*.299,1.824,7.91],[.02,.12,.47],black)
    for(let i=0;i<9;i++){
      const z=9.68+i*.134
      g.box([s*(.597-i*.008),.718,z],[.029,.088,.069],black,[0,0,-s*.69])
    }
    const x=s*.058
    g.face(steel,[x,.19,14.38],[x,1.08,14.61],[x,1.03,14.98],[x,.14,15.18])
  }
  g.face(zinc,[-.058,1.08,14.61],[.058,1.08,14.61],[.058,.19,14.38],[-.058,.19,14.38])
  for(const [z,y] of [[5.02,.984],[6.17,1.01],[9.45,1],[11.26,.901],[12.4,.795]]){
    g.ring([0,y,z],[.165,.165,.16],charcoal,[Math.PI/2,0,0])
    g.box([0,y+.02,z],[.15,.023,.033],zinc)
  }
  const hull=g.build('Moored submarine',true)
  site.add(hull)
  animate.push((time,wave)=>{
    hull.position.y=.38*(wave?.(origin.x,origin.z+10)??0)
    hull.rotation.z=.008*Math.sin(time*.91)
  })
  block(bounds,0,7.91,1.91,11.94)
  for(const [z,r] of [[14,.51],[14.73,.39],[15.25,.26]])bounds?.circle(origin.x,origin.z+z,r)
}

function rail(g:Geometry,x:number,z:number,X:number,Z:number,y:number){
  const n=Math.ceil(Math.hypot(X-x,Z-z)/.83)
  for(let i=0;i<=n;i++){
    const u=x+(X-x)*i/n,v=z+(Z-z)*i/n
    g.post([u,y,v],[u,y+.39,v],.023,charcoal)
  }
  for(const h of [.17,.36])g.post([x,y+h,z],[X,y+h,Z],.018,steel)
}

function lattice(g:Geometry,x:number,y:number,z:number,h:number,w:number,top=w){
  const n=Math.ceil(h/.69)
  const corner=(s:number,t:number,i:number):Point=>{
    const r=(w+(top-w)*i/n)/2
    return [x+s*r,y+h*i/n,z+t*r]
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    g.post(corner(s,t,0),corner(s,t,n),.047,steel)
    for(let i=0;i<n;i++){
      const u=corner(s,t,i)
      g.post(u,corner(t,-s,i),.027,zinc)
      g.post(u,corner(t,-s,i+1),.026,steel)
      g.post(corner(t,-s,i),corner(s,t,i+1),.017,zinc)
    }
  }
}

function radar(g:Geometry,x:number,y:number,z:number,h:number){
  lattice(g,x,y,z,h,.91,.44)
  y+=h
  g.box([x,y,z],[.86,.094,.86],zinc)
  for(const s of [-1,1])rail(g,x+s*.398,z-.38,x+s*.398,z+.38,y)
  g.post([x,y,z],[x,y+.67,z],.068,steel)
  const point=(a:number,r:number,d:number):Point=>[x+r*Math.cos(a),y+.64+r*Math.sin(a)*.774+d*.633,z-r*Math.sin(a)*.633+d*.774]
  for(let i=0;i<16;i++){
    const a=tau*i/16,b=tau*(i+1)/16
    g.face(i%2?0xcdd2d2:0xbcc5c7,point(0,0,0),point(a,.439,.148),point(b,.439,.148))
    g.post(point(a,.439,.148),point(b,.439,.148),.022,edge)
  }
  g.post(point(0,0,0),point(0,0,.61),.023,steel)
}

function gantry(g:Geometry,s:number){
  const x=s*3.14,z=5.64
  g.box([x,1.17,z],[.81,.26,.81],steel)
  lattice(g,x,1.3,z,2.43,.454)
  for(const t of [-1,1]){
    for(const h of [3.68,4.03])g.post([x+t*.194,h,3.68],[x+t*.194,h,7.68],.047,steel)
    for(let i=0;i<12;i++){
      const v=3.68+i/3
      g.post([x+t*.194,3.68,v],[x+t*.194,4.03,v+1/3],.024,zinc)
      g.post([x+t*.194,4.03,v],[x+t*.194,3.68,v+1/3],.022,steel)
      g.post([x-.19,4.03,v],[x+.19,4.03,v],.028,steel)
    }
  }
  g.post([x,3.8,7.49],[x,2.46,7.49],.013,black)
  g.box([x,2.47,7.49],[.15,.187,.135],ochre)
  g.ring([x,2.31,7.49],[.086,.089,.16],steel)
}

function crane(g:Geometry,x:number,z:number,large=false){
  const h=large?3.76:1.96,reach=large?2.64:1.61,dir=large?1:Math.sign(x)*-1
  const tip:Point=[x+dir*reach,h+1.39,z+.21]
  if(large)lattice(g,x,1.1,z,h-1.1,.53,.36)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      g.box([x+.39*s,1.11,z+t*.31],[.22,.14,.21],charcoal)
      if(!large)g.post([x+.39*s,1.17,z+.31*t],[x,1.58,z],.065,steel)
    }
    const foot:Point=[x,h,z+s*.171]
    g.post(foot,tip,.044,steel)
    const end:Point=[x-.12*dir,h+.69,z+s*.171]
    g.post(foot,end,.033,steel)
    g.post(end,tip,.019,black)
    for(let i=0;i<10;i++){
      const point=(t:number,dy:number):Point=>[x+dir*t*reach,h+t*1.39+dy*(1-t),z+s*.171*(1-t)+.21*t]
      g.post(point(i/10,.34),point((i+1)/10,.34),.029,steel)
      g.post(point(i/10,0),point((i+1)/10,.34),.021,zinc)
      g.post(point(i/10,.34),point((i+1)/10,0),.018,zinc)
    }
  }
  g.box([x,h-.123,z],[.79,.49,.63],zinc)
  g.box([x,h,z+.326],[.54,.149,.03],glass)
  const [u,y,v]=tip
  g.post(tip,[u,y-1.22,v],.017,black)
  g.rock([u,y-1.21,v],[.083,.103,.081],ochre)
  if(large){
    for(const s of [-1,1])for(const t of [-1,1])
      g.post([u,y-1.21,v],[u+.29*s,y-1.69,v+.28*t],.014,charcoal)
    crate(g,u,y-2.27,v)
  }
}

function crate(g:Geometry,x:number,y:number,z:number){
  g.box([x,y+.297,z],[.66,.59,.614],0xb69465)
  for(const s of [-1,1])g.box([x+s*.208,y+.296,z],[.04,.61,.634],0x695841)
}

function quay(g:Geometry,bounds:Boundaries|undefined,s:number){
  const slab=(x:number,z:number,w:number,d:number)=>{
    block(bounds,x,z,w,d)
    g.box([x,-.24,z],[w,2.34,d],0x808386)
    g.beveledBox([x,.964,z],[w+.012,.152,d+.012],concrete)
  }
  slab(s*7.68,4.91,8.28,11.14)
  slab(s*3.06,6.14,1.01,4.33)
  slab(s*4.73,12.986,2.08,5.01)
  // Saw cuts in the apron and dark rubber fenders along the pier ends.
  for(let i=0;i<5;i++){
    g.box([s*(4.14+i*1.69),1.042,5.67],[.014,.006,9.21],0x968f84)
    g.box([s*7.68,1.043,2.14+i*1.77],[7.97,.006,.014],0x9d978d)
  }
  for(const t of [-1,1])g.box([s*4.73+t*.65,.394,15.53],[.13,1.18,.121],charcoal)
  gantry(g,s)
  crane(g,s*4.71,12.47)
  rail(g,s*2.606,6.46,s*2.606,8.22,apron)
  for(const t of [-1,1]){
    const x=s*4.73+t*.967
    for(let i=0;i<5;i++){
      const z=10.88+i*1.052
      g.box([x+t*.114,.44,z],[.126,1.14,.156],charcoal)
      g.post([x-t*.16,1.03,z],[x-t*.16,1.22,z],.07,steel)
      g.post([x-t*.16,1.2,z],[x-t*.16,1.25,z],.098,black)
    }
  }
  for(const z of [5.04,6.99,9.09,11.58,14.23]){
    const x=s*(z>10?3.66:z>8.31?3.53:2.55)
    for(const d of [-.114,.114])g.post([x,.026,z+d],[x,1.22,z+d],.026,steel)
    for(let i=0;i<7;i++)g.post([x,.124+i*.154,z-.114],[x,.124+i*.154,z+.114],.022,ochre)
  }
  for(let i=0;i<16;i++)g.box([s*(5.46+i*.218),1.05,9.16],[.119,.019,.345],ochre,[0,.57,0])
  const wall=(x:number,z:number,w:number,d:number)=>{
    g.box([x,1.11,z],[w,1.76,d],0x999991)
    g.box([x,2,z],[w+.051,.093,d+.051],concrete)
    if(w>d)rail(g,x-w/2,z,x+w/2,z,2.04)
    else rail(g,x,z-d/2,x,z+d/2,2.04)
  }
  wall(s*9.26,10.44,5.19,.283)
  if(s>0)wall(11.71,5.1,.27,10.64)
  else{
    wall(-11.71,2.05,.27,4.86)
    wall(-11.71,8.43,.27,4.21)
    for(let i=0;i<14;i++)g.box([-11.71,1.34,4.53+i*.13],[.067,1.33,.045],steel)
    g.box([-11.71,1.97,5.42],[.08,.083,1.98],steel)
    g.box([-11.14,1.48,6.66],[.86,.91,.82],concrete)
    g.box([-11.14,1.77,6.66],[.87,.28,.83],glass)
    g.box([-11.14,1.96,6.66],[.96,.11,.92],steel)
  }
  for(const x of [s*11.71,s*6.73])g.box([x,1.22,10.44],[.47,1.97,.47],concrete)
}

function offices(g:Geometry){
  for(const [x,z,w,d] of [[-6.78,3.57,3.57,1.92],[5.8,3.51,1.98,1.7]]){
    g.box([x,1.953,z],[w,1.83,d],concrete)
    g.box([x,2.891,z],[w+.15,.138,d+.15],edge)
    g.box([x,2.964,z],[w-.061,.032,d-.061],0x858781)
    for(const s of [-1,1]){
      for(let i=0;i<Math.floor(w/.35);i++)g.box([x-w/2+.213+i*.35,2.54,z+s*d/2],[.292,.27,.03],glass)
      for(let i=0;i<4;i++)g.box([x+s*w/2,2.54,z-d/2+.263+i*.4],[.035,.27,.309],glass)
      g.box([x+s*(w/2-.415),1.64,z+d/2],[.54,.24,.038],glass)
    }
    g.box([x,1.413,z+d/2],[.59,.76,.061],steel)
    g.box([x,1.84,z+d/2+.074],[.74,.095,.242],zinc)
    for(let i=0;i<2;i++){
      const u=x-w/2+.397+i*.51
      g.box([u,3.062,z+.34],[.45,.18,.44],concrete)
      g.post([u,3.15,z+.34],[u,3.18,z+.34],.161,steel)
    }
  }
  const x=-6.18,z=3.56
  g.box([x,3.54,z],[.93,1.21,.88],concrete)
  g.box([x,4.12,z],[1.22,.167,1.05],zinc)
  for(let i=0;i<8;i++){
    const corner=(j:number,r:number,y:number):Point=>[x+Math.sin(j*tau/8)*r,y,z+Math.cos(j*tau/8)*r]
    g.face(glass,corner(i,.585,4.2),corner(i+1,.585,4.2),corner(i+1,.727,4.71),corner(i,.727,4.71))
    g.post(corner(i,.585,4.2),corner(i,.727,4.71),.025,steel)
  }
  g.post([x,4.71,z],[x,4.83,z],.777,edge)
  for(let i=-1;i<=1;i++)g.post([x+.31*i,4.77,z],[x+.31*i,5.6-i*.17,z],.021,steel)
  radar(g,-9.55,1.04,3.95,2.88)
  radar(g,5.94,2.98,3.24,2.02)
  crane(g,5.81,7.51,true)

  // Service shed, roof vents, external pipes and twin pressure vessels.
  g.box([9.27,1.91,5.22],[3.81,1.74,3.05],concrete)
  for(const s of [-1,1]){
    const u=9.27+s*1.907
    g.face(concrete,[u,2.78,3.695],[u,2.78,6.745],[u,3.48,5.22])
    g.box([9.27,3.13,5.22+s*.839],[4.09,.111,1.91],0x747b7c,[-s*.417,0,0])
    for(let i=0;i<6;i++)g.box([u,2.48,4.08+i*.452],[.048,.205,.374],glass)
    g.box([u,1.593,5.22],[.05,1.11,1.03],steel)
    for(let i=0;i<8;i++)g.box([u+s*.035,1.127+i*.129,5.22],[.031,.08,1.01],zinc)
    const a=9.27+s*.91
    g.box([a,3.24,6.07],[.772,.068,.539],edge,[.417,0,0])
    for(let i=0;i<5;i++)g.box([a,3.354-.046*i,5.91+i*.096],[.675,.038,.053],charcoal,[.417,0,0])
    g.post([a,1.07,7.03],[a,1.79,7.03],.112,steel)
    g.post([a,1.79,7.03],[a,1.79,6.61],.112,steel)
    const pipe=10.37+s*.303
    g.post([pipe,3.12,5.31],[pipe,3.87,5.31],.093,zinc)
    g.post([pipe,3.84,5.31],[pipe,4,5.54],.093,zinc)
  }
  g.post([10.41,1.08,8.98],[10.41,2.32,8.98],.555,edge)
  for(const h of [1.16,2.29])g.ring([10.41,h,8.98],[.561,.561,.288],steel,[Math.PI/2,0,0])
  g.post([8.29,1.53,8.02],[8.29,1.53,9.37],.42,edge)
  for(const v of [8.13,9.25]){
    g.ring([8.29,1.53,v],[.43,.43,.451],steel)
    g.box([8.29,1.153,v],[.73,.218,.142],steel)
  }
}

function cargo(g:Geometry,light:Geometry){
  for(const [x,z,y,color] of [[-9.84,8.81,1.04,0xa8916d],[-8.83,8.81,1.04,0x965438],
    [-7.81,8.81,1.04,0x47665f],[-8.48,8.81,1.85,0x506b7e]]){
    g.box([x,y+.407,z],[.94,.808,2.02],color)
    for(let i=0;i<19;i++){
      g.box([x,y+.818,z-.95+i*.105],[.936,.034,.039],zinc)
      for(const s of [-1,1])g.box([x+s*.474,y+.404,z-.95+i*.105],[.041,.779,.034],color)
    }
    for(const s of [-1,1])g.box([x+s*.208,y+.403,z+1.022],[.031,.77,.035],charcoal)
  }
  for(const [x,z] of [[-5.45,4.91],[-5.98,4.91],[-10.17,2.21],[6.95,5.94],[6.92,6.63]])crate(g,x,apron,z)
  for(const [x,z] of [[-4.61,4.62],[-4.91,4.62],[4.45,4.83],[7.01,4.24],[7.01,8.86],[7.01,8.49],[-9.04,5.26]]){
    g.post([x,apron,z],[x,1.503,z],.147,x<0||z<4.3?red:steel)
    for(const h of [1.17,1.39])g.post([x,h,z],[x,h+.025,z],.155,charcoal)
  }
  for(const [x,z] of [[-10.84,1.73],[4.61,3.43],[11.01,9.55]]){
    g.post([x,1,z],[x,4.16,z],.033,steel)
    for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
      g.box([x+i*.225,4.11+j*.19,z],[.202,.166,.127],steel)
      light.box([x+i*.225,4.11+j*.19,z+.073],[.16,.121,.038],0xfff0c8)
    }
  }
  for(const [x,z] of [[-4.32,5.61],[-4.85,10.75],[-4.6,14.39],[4.21,11.57],[4.81,12.98],[5.22,13.71],[3.71,4.67]]){
    for(const s of [-1,1]){
      g.post([x+s*.057,1.038,z],[x+s*.039,1.29,z],.031,charcoal)
      g.post([x+s*.082,1.432,z],[x+s*.113,1.296,z+.065],.026,steel)
    }
    g.rock([x,1.39,z],[.113,.168,.087],steel)
    g.rock([x,1.576,z],[.072,.089,.075],0xb98258)
    g.post([x,1.628,z],[x,1.69,z],.091,x<0?ochre:charcoal)
  }
}

function patrol(site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  const g=new Geometry(),x=2.71,z=12.86
  const hull=(i:number,s:number,h:number):Point=>[s*[.49,.54,.57,.56,.5,.327,.014][i],h+(i>4?(i-4)*.057:0),i*.626-1.878]
  for(let i=0;i<6;i++){
    for(const s of [-1,1]){
      g.face(steel,hull(i,s,-.23),hull(i,s,.25),hull(i+1,s,.25),hull(i+1,s,-.23))
      g.face(edge,hull(i,s,.25),hull(i,s,.43),hull(i+1,s,.43),hull(i+1,s,.25))
      g.post(hull(i,s,.675),hull(i+1,s,.675),.013,zinc)
      g.post(hull(i,s,.43),hull(i,s,.675),.014,zinc)
      g.post(hull(i,s,.231),hull(i+1,s,.231),.031,charcoal)
    }
    g.face(concrete,hull(i,-1,.43),hull(i,1,.43),hull(i+1,1,.43),hull(i+1,-1,.43))
  }
  g.box([0,.12,-1.865],[.968,.61,.037],steel)
  g.beveledBox([0,.658,.014],[.83,.46,1.984],edge)
  g.box([0,.938,.25],[.702,.271,1.317],glass)
  g.box([0,1.11,.25],[.796,.073,1.413],edge)
  for(const s of [-1,1]){
    for(let i=0;i<=4;i++)g.box([s*.356,.946,-.401+i*.326],[.031,.263,.046],concrete)
    g.box([s*.148,.944,.91],[.038,.292,.03],concrete)
    g.post([s*.254,1.13,.031],[s*.254,1.68,.031],.014,steel)
  }
  g.post([0,1.12,-.189],[0,1.981,-.189],.032,steel)
  g.box([0,1.641,-.189],[.614,.037,.039],zinc)
  g.post([0,1.15,.42],[0,1.244,.42],.122,concrete)
  const boat=g.build('Harbour patrol launch',true)
  site.add(boat)
  boat.position.set(x,0,z)
  block(bounds,x,z,1.15,3.76)
  animate.push((t,wave)=>{
    boat.position.y=wave?.(origin.x+x,origin.z+z)??0
    boat.rotation.z=.039*Math.cos(t*1.54)
    boat.rotation.x=.018*Math.sin(t*1.79)
  })
}

function markers(site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  for(const [x,z,r] of [[-10.85,18.48,.405],[-2.53,15.4,.219],[4.47,16.41,.222],[10.51,16.02,.378]]){
    const g=new Geometry()
    g.post([0,-.17,0],[0,.18,0],r,charcoal)
    g.post([0,.12,0],[0,.246,0],r*.968,red)
    const h=r*2.87
    for(let i=0;i<4;i++){
      const p=(j:number,t:number):Point=>[Math.sin(tau*j/4)*r*(.68-.47*t),.223+h*t,Math.cos(tau*j/4)*r*(.68-.47*t)]
      g.post(p(i,0),p(i,1),.023,charcoal)
      for(let j=0;j<3;j++)g.post(p(i,j/3),p(i+1,(j+1)/3),.014,steel)
    }
    g.post([0,h+.201,0],[0,h+.307,0],r*.34,charcoal)
    g.rock([0,h+.352,0],[.074,.096,.074],red)
    const buoy=g.build('Outer fairway marker',true)
    site.add(buoy)
    buoy.position.set(x,0,z)
    bounds?.circle(origin.x+x,origin.z+z,r)
    animate.push((t,wave)=>{
      buoy.position.y=wave?.(origin.x+x,origin.z+z)??0
      buoy.rotation.z=.119*Math.sin(t*1.83+x)
    })
  }
}

function sign(g:Geometry){
  const angle=-.48,c=Math.cos(angle),s=Math.sin(angle)
  const p=(u:number,h:number,v:number):Point=>[-9.1+u*c+v*s,h,12.04-u*s+v*c]
  for(let i=0;i<6;i++)g.rock([-11.31+i*.74,.12,12.33+.47*Math.sin(i*.68)],[.67,.51,.69],i%2?0x626568:0x747778,[0,i,.2])
  for(const u of [-.87,.87])g.box(p(u,.92,0),[.163,2.07,.169],0x6e5038,[0,angle,0])
  g.beveledBox(p(0,1.86,0),[2.61,1.36,.181],0x72553d,[0,angle,0])
  g.beveledBox(p(0,1.86,.094),[2.42,1.19,.056],0x453e35,[0,angle,0])
  const letters:typeof glyphs={...glyphs,I:[[.35,0,.35,1],[.1,1,.6,1],[.1,0,.6,0]],
    S:[[.7,.82,.55,1,.16,1,0,.82,.09,.61,.61,.4,.7,.19,.53,0,.16,0,0,.18]]}
  for(const [row,title] of ['SUBMARINE','BASE'].entries()){
    for(let i=0;i<title.length;i++)for(const a of letters[title[i]]){
      const q=(j:number)=>p((i+.15-title.length/2+a[j])*.238,1.94-row*.489+a[j+1]*.332,.134)
      for(let j=2;j<a.length;j+=2)g.post(q(j-2),q(j),.017,edge)
    }
  }
}

export function submarineBase(site:Group,g:Geometry,light:Geometry,bounds:Boundaries|undefined,animate:Motion[]){
  cliffs(g)
  bunker(g,light,bounds)
  for(const s of [-1,1])quay(g,bounds,s)
  offices(g)
  cargo(g,light)
  submarine(site,bounds,animate)
  patrol(site,bounds,animate)
  markers(site,bounds,animate)
  sign(g)
}
