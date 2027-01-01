import { type Group } from 'three'
import type { Boundaries } from '../navigation/collisions'
import { Geometry, type Point } from '../terrain/geometry'
import { rockCourses, rockMound } from '../terrain/geology'
import { geographyCoasts, landmarks } from '../world/geography'
import { glyphs } from './home/homeVillage'

const tau=Math.PI*2
const steel=0x56606a, dark=0x343638, grey=0x94908a, white=0xe9e4d4, glass=0x395565, yellow=0xf4bd43
const basalt=[0x443a39,0x514643,0x624c44,0x64554a,0x403939,0x774438]
const lava=[0xff4c09,0xff9718,0xffcb37,0xff7114]
type Motion=(t:number,height?:(x:number,z:number)=>number)=>void

function fumarole(site:Group,animate:Motion[],x:number,y:number,z:number,size:number,sulfur=false){
  for(let i=0;i<9;i++){
    const g=new Geometry()
    g.rock([0,0,0],[1,.92,.94],sulfur?0xf5dd79:i%2?0xeeeae1:0xc2beb9,[i,i*.75,0],i)
    const puff=g.build('Windblown steam',false)
    site.add(puff)
    animate.push(time=>{
      const f=(time*.17+i/9+Math.abs(x)*.07)%1
      const spread=size*f
      puff.position.set(x+spread*(1.72*f+Math.sin(i*7)*.91),y+f*size*5.7,z+spread*Math.cos(i*5))
      puff.scale.setScalar(size*(.21+.8*f)*Math.min(1,(1-f)*6)*(1+.31*Math.sin(i*2)))
    })
  }
}

function cone(g:Geometry,hot:Geometry,site:Group,animate:Motion[]){
  // The front channel shares its edges with the cone at every elevation.
  const levels=[[13.1,1.92,0],[12.34,2.75,-.12],[10.49,4.1,.014],[8.18,5.85,.137],
    [6.91,7.48,.23],[6.68,8.72,.072],[6.63,11.15,.19]]
  const n=32
  const point=(j:number,i:number):Point=>{
    const [y,r,bend]=levels[j],a=i*tau/n
    const angle=a+bend*Math.pow(Math.max(0,Math.cos(a)),3)
    const channel=i===0||i===n
    const channelBlend=Math.min(1,Math.max(0,(Math.min(i,n-i)-1)/4))
    const radius=r*(1+.066*Math.sin(7*a+j*(1-.38*channelBlend))+
      (.043+.004*channelBlend)*Math.sin(11*a-j*(1-.56*channelBlend))+.021*channelBlend*Math.sin(23*a))
    const reach=Math.cos(a)<0 ? .74 : 1
    return [7+radius*Math.sin(angle)*reach,y+(channel?-.27:.45*Math.cos(a*9+j)), -3+radius*Math.cos(angle)*reach]
  }
  const lip=([x,,z]:Point):Point=>[7+(x-7)*.75,12.51,-3+(z+3)*.75]
  const cut=(j:number,i:number):Point=>{
    const a=point(j,i),b=point(j,i+1)
    const t=i===0?.71-.29*j/6:.29+.29*j/6
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
  }
  const profile=(points:Point[])=>{
    const [x,,z]=points[6]
    return [lip(points[0]),...points,[x,5.34,z] as Point]
  }
  const rock=[profile(levels.map((_,j)=>cut(j,0)))]
  for(let i=1;i<=n-1;i+=.5)rock.push(profile(levels.map((_,j)=>point(j,i))))
  rock.push(profile(levels.map((_,j)=>cut(j,n-1))))
  rockCourses(g,rock,[0x5b473e,0x53413a,0x4b3d38,0x584841,0x655349,0x52423d,0x5e4b43,0x52443e,0x57453c],false)
  // The inner rim closes over the first and last strips of the lava cut.
  g.face(0x544039,lip(point(0,0)),lip(cut(0,0)),cut(0,0),point(0,0))
  g.face(0x544039,lip(cut(0,n-1)),lip(point(0,n)),point(0,n),cut(0,n-1))
  for(const i of [0,n-1]){
    const a=cut(6,i),b=point(6,i===0?0:n)
    g.face(0x52423d,a,b,[b[0],5.34,b[2]],[a[0],5.34,a[2]])
  }
  for(let i=0;i<n;i++){
    const rim=i===0||i===n-1?[i,i+1]:[i,i+.5,i+1]
    for(let k=0;k<rim.length-1;k++)hot.face(lava[i%4],lip(point(0,rim[k])),lip(point(0,rim[k+1])),[7,12.59,-3])
    for(let j=0;j<levels.length-1;j++){
      const p=point(j,i),s=point(j+1,i)
      if(i===0||i===n-1){
        const channel=i===0?0:n,l=cut(j,i),m=cut(j+1,i)
        hot.face(lava[(i+j)%4],l,m,point(j,channel))
        hot.face(lava[(i+j+1)%4],m,point(j,channel),point(j+1,channel))
      }else if((i===5||i===27||i===16)&&j<4)hot.post(p,s,.091,0xff5a08)
    }
  }
  for(let i=0;i<15;i++){
    const angle=i*2.4
    const x=14.92+2.38*Math.sin(angle),z=1.25+2.39*Math.cos(angle)
    g.rock([x,6.23,z],[.86,.27,.77],basalt[i%5])
  }
  const edge=point(6,0)
  // Carry the lava over the ledge first, then down the face of the island.
  const fall=(u:number,v:number):Point=>[
    edge[0]+(u-3.5)*.261+.10*Math.sin(v*2)+.064*Math.sin(u*3+v*5),
    v===0?edge[1]+.015:6.41*(1-(v-1)/5),
    edge[2]+(v===0?-.14:.75+(v-1)*.16)+.046*Math.sin(u*5),
  ]
  for(let i=0;i<7;i++)for(let j=0;j<6;j++){
    hot.face(lava[[0,1,2,2,1,2,0][i]],fall(i,j),fall(i+1,j),fall(i+1,j+1),fall(i,j+1))
  }
  for(let i=0;i<14;i++)hot.rock([edge[0]+1.1*Math.sin(i),.14,edge[2]+1.33+.68*Math.cos(i)],[.69,.26,.65],lava[i%4])
  fumarole(site,animate,7,12.58,-3,1.44)
  for(const x of [edge[0]-1.42,edge[0]+1.38])fumarole(site,animate,x,.25,edge[2]+1.4,.59)
  for(const [x,z] of [[13.7,2.1],[16.9,-4.6],[-4.65,-7.83]]){
    g.rock([x,6.11,z],[.94,1.19,.91],basalt[2])
    fumarole(site,animate,x,7.04,z,.52,true)
    if(x<0)continue
    for(let i=0;i<6;i++){
      let p:Point=[x,6.37,z]
      for(let j=0;j<4;j++){
        const a=i*1.047+.48*Math.cos(i+j*4)
        const q:Point=[p[0]+.74*Math.cos(a),6.37,p[2]+.74*Math.sin(a)]
        hot.post(p,q,.059,0xff4b0b)
        p=q
      }
    }
  }
}

function rail(g:Geometry,a:Point,b:Point){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/.85)
  const at=(t:number,y:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+y,a[2]+(b[2]-a[2])*t]
  for(let i=0;i<=n;i++)g.post(at(i/n,0),at(i/n,.56),.026,steel)
  for(const h of [.28,.56])g.post(at(0,h),at(1,h),.022,grey)
}

function tank(g:Geometry,x:number,y:number,z:number,r:number){
  g.post([x,y,z],[x,y+r*2.15,z],r,0xc3c0b6)
  for(const h of [.1,1.99,2.14])g.post([x,y+r*h,z],[x,y+r*(h+.056),z],r*1.04,steel)
  for(let i=0;i<8;i++){
    const u=x+r*Math.cos(i*tau/8),v=z+r*Math.sin(i*tau/8)
    g.post([u,y,v],[u,y+2.18*r,v],.031,grey)
    g.post([u,y+2.18*r,v],[x,y+2.34*r,z],.025,grey)
  }
}

function lab(g:Geometry,x:number,z:number,r:number){
  const base=6.3
  const p=(i:number,j:number):Point=>{
    const a=i*tau/14,h=j*Math.PI/10
    return [x+r*Math.cos(h)*Math.sin(a),base+1.41+r*.79*Math.sin(h),z+r*Math.cos(h)*Math.cos(a)]
  }
  g.post([x,base-.24,z],[x,base+1.4,z],r*.99,0xb1aea3)
  for(let i=0;i<14;i++){
    for(let j=0;j<5;j++){
      const a=p(i,j),b=p(i+1,j),c=p(i+1,j+1),d=p(i,j+1)
      g.face((i+j)%2?white:0xd6d4ca,a,b,c)
      g.face(0xe4e2da,a,c,d)
      g.post(a,b,.021,grey)
      g.post(a,d,.021,grey)
      g.post(a,c,.014,grey)
    }
    const a=(i+.5)*tau/14
    const centre:Point=[x+.99*r*Math.sin(a),base+.91,z+.99*r*Math.cos(a)]
    g.box(centre,[.431*r,.76,.13],grey,[0,a,0])
    g.box(centre,[.382*r,.56,.16],glass,[0,a,0])
  }
  const top=base+1.41+r*.79
  g.post([x,top-.12,z],[x,top+.06,z],.45,steel)
  g.post([x,top,z],[x,top+.08,z],.35,grey)
  g.post([x,top,z],[x,top+1.28,z],.027,steel)
  g.box([x+r,base+.71,z],[.87,1.43,1.12],white)
  g.box([x+r,base+.62,z+.58],[.55,1.22,.08],dark)
}

function facility(g:Geometry,site:Group,animate:Motion[]){
  lab(g,-7.46,-5.68,2.28)
  lab(g,-.91,3.64,1.68)
  for(const [x,z,w,d,h] of [[-3.46,-10.34,4.65,3.8,2.52],[-1,-8.37,2.73,2.26,1.83],[-5.84,-7.98,2.23,1.76,1.38],[1.82,2.09,1.68,1.43,.82]]){
    g.beveledBox([x,6.22+h/2,z],[w,h,d],0xb5b3ab)
    g.box([x,6.19+h,z],[w+.14,.2,d+.13],steel)
    g.box([x,6.34+h,z],[w,.15,d],white)
    for(let i=0;i<7;i++)g.box([x+.19*i-.59,6.45+h,z],[.11,.16,.78],grey)
    for(const s of [-1,1]){
      g.box([x+s*w*.44,6.2+h/2,z+d/2],[.14,h,.16],steel)
      g.box([x+s*w*.21,6.1+h*.54,z+d/2],[w*.32,h*.58,.1],glass)
    }
  }
  for(const [x,z,h] of [[-1.77,-11.27,10.51],[-1.12,-10.36,10.69],[2.17,2.11,8.21]]){
    g.post([x,6.3,z],[x,h,z],.165,steel)
    g.post([x,h-.25,z],[x,h,z],.19,grey)
    fumarole(site,animate,x,h,z,.353)
  }
  for(const x of [-10.31,-6.16]){
    const z=x<-9?-6.7:-11.46
    for(const s of [-1,1]){
      g.post([x+s*.29,6.3,z],[x+s*.1,9.58,z],.047,steel)
      for(let i=0;i<6;i++)g.post([x+s*(.29-i*.03),6.3+i*.52,z],[x-s*(.26-i*.03),6.82+i*.52,z],.028,steel)
      g.box([x+s*.24,9.21,z],[.134,.58,.16],grey)
    }
    g.post([x,6.3,z],[x,10.57,z],.029,steel)
  }
  for(const s of [-.19,.19]){
    const pipe:Point[]=[[-.1,7.54,-8+s],[.83+s,7.54,-8+s],[.83+s,7.19,-6],[-3.32+s,7.19,-2.7],[-3.32+s,7.19,-1.83],[.15+s,7.19,1+s],[1.53+s,7.19,-.53],[1.53+s,7.68,-1.54],[2.73,7.68,-2.45+s]]
    for(let i=1;i<pipe.length;i++){
      const p=pipe[i]
      g.post(pipe[i-1],p,.137,0xc7c6bd)
      g.rock(p,[.165,.164,.165],steel)
      g.post([p[0],6.17,p[2]],p,.056,steel)
    }
  }
  rail(g,[-12.31,6.31,-6.68],[-12.31,6.31,-2.64])
  rail(g,[-12.31,6.31,-2.64],[-7.44,6.31,-.12])
  rail(g,[-6.79,6.31,-2.43],[-4.51,6.31,-2.43])
  tank(g,-3.1,6.2,2.57,.72)
  // Elevated landing pad and parked helicopter.
  const x=2.48,z=-10.31,y=8.96
  for(const s of [-1,1])for(const t of [-1,1]){
    g.post([x+s,6,z+t],[x+s,y,z+t],.078,steel)
    g.post([x+s,6,z+t],[x-s,y,z+t],.059,steel)
  }
  g.post([x,y-.23,z],[x,y,z],1.96,steel)
  for(const r of [1.29,1.88])g.ring([x,y+.038,z],[r,r,.29],r>1.5?white:yellow,[Math.PI/2,0,0])
  g.rock([x,y+.57,z],[.42,.4,.91],white)
  g.rock([x,y+.59,z+.45],[.395,.349,.56],glass)
  g.post([x,y+.55,z],[x+.76,y+1.01,z-1.56],.118,grey)
  g.post([x,y+.8,z],[x,y+1.23,z],.047,steel)
  for(const s of [-1,1]){
    g.post([x+s*.35,y+.13,z-.65],[x+s*.35,y+.13,z+.69],.047,dark)
    g.post([x+s*.35,y+.13,z],[x,y+.5,z],.052,steel)
    g.box([x,y+1.23,z],[3.03,.038,.093],dark,[0,.28+s*Math.PI/4,0])
  }
  for(const [u,v] of [[2.82,7.54],[3.48,8.23],[-3.61,-5.53]]){
    for(const s of [-1,1])g.post([u+s*.059,6.3,v],[u+s*.048,6.61,v],.038,dark)
    g.post([u,6.59,v],[u,6.88,v],.098,0xba5028)
    g.rock([u,6.98,v],[.085,.104,.088],yellow)
  }
  // Cliff-edge observation deck.
  for(const s of [-1,1])for(const t of [-1,1]){
    g.post([3.48+s,1.32,7+t],[3.48+s,6.19,7+t],.091,steel)
    g.post([3.48+s,2.91,7+t],[3.48-s,6.16,7+t],.067,grey)
  }
  g.post([3.48,6,7],[3.48,6.29,7],2.02,grey)
  const rim=(i:number):Point=>[3.48+1.97*Math.sin(i*tau/12),6.3,7+1.97*Math.cos(i*tau/12)]
  for(let i=0;i<12;i++)if(i!==7)rail(g,rim(i),rim(i+1))
  g.box([3.91,6.79,6.72],[1.21,1,1.01],white)
  g.box([3.91,6.91,7.24],[.79,.38,.08],glass)
  g.post([4.23,7.2,6.51],[4.23,8.65,6.51],.031,steel)
  for(const s of [-1,1])rail(g,[.55,6.31,4.12+s*.44],[2.5,6.31,5.64+s*.44])
  g.box([1.52,6.18,4.88],[2.73,.2,.98],grey,[0,-.66,0])
}

function island(g:Geometry){
  const coast=geographyCoasts.find(bank=>bank.name==='Volcano island')!
  const ring=coast.outline.map(([x,z])=>[x-coast.dx,z-coast.dz])
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length]
    g.face(0x72554b,[x*.951,6.3,z*.951],[u*.951,6.3,v*.951],[0,6.3,-5])
    if(i%2===0){
      g.rock([x,.33,z],[1.08,1.46,1.04],basalt[i%6])
    }
  }
  const profiles=ring.flatMap(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    const count=Math.ceil(Math.hypot(u-x,v-z)/1.15)
    return Array.from({length:count},(_,j)=>{
      const t=j/count,px=x+(u-x)*t,pz=z+(v-z)*t
      const cut=.012*Math.sin(px*1.36+pz*.69)+.009*Math.cos(px*2.44-pz*1.8)
      const seam=.18*Math.sin(px*.53+pz*.57)
      const p=(scale:number,y:number):Point=>[px*scale,y,pz*scale]
      return [p(1,-.84),p(.985,.05),p(.957+cut,1.12+seam),p(.928+cut,2.53+seam),
        p(.952+cut,2.81+seam),p(.953+cut,4.56+seam),p(.968+cut,4.86+seam),p(.962,5.9),p(.951,6.3)]
    })
  })
  rockCourses(g,profiles,[0x433b37,0x443b38,0x554640,0x4c403b,0x625047,0x5d4d45,0x67564a,0x73594d,0x72554b])
  for(const [x,z,r] of [[-5,-14,2.3],[-2,-14,3.76],[.13,-15,4.25],[3.2,-14,2.22],[7,-11.4,2.43],[11,-9,1.93],[14,-7,1.94],[2.81,17.86,1.18],[1.6,17.22,.79],[-4.4,18,.64]]){
    if(z>0)g.rock([x,1,z],[r*1.35,r*1.1,r],basalt[1])
    else rockMound(g,[x,6.06,z],[r*1.35,r*1.17,r],x*.38,
      [0x51443e,0x564741,0x605047,0x52463f,0x69574c,0x614f46,0x6d5a4d,0x6d5a4d])
  }
  for(const [x,y,z,h] of [[18.45,6.27,2.64,1.32],[-4.39,.87,18.96,1.86]]){
    const top:Point=[x-.38,y+h,z]
    g.post([x,y-.23,z],top,.074,0x644328)
    for(let i=0;i<10;i++){
      const a=i*2.4
      const p=(r:number,v:number,w:number):Point=>[top[0]+r*Math.cos(a)-w*Math.sin(a),top[1]+v,z+r*Math.sin(a)+w*Math.cos(a)]
      for(const s of [-1,1]){
        g.face(0x76872e,top,p(.45,.12,s*.146),p(.47,.23,0))
        g.face(0x91a339,p(.45,.12,s*.146),p(.47,.23,0),p(.94,-.32+.18*Math.cos(i),0))
      }
      g.rock([x+.56*Math.sin(a),y,z+.36*Math.cos(a)],[.17,.21,.23],i%2?0x676636:0x57544a)
    }
  }
}

function cargo(g:Geometry,x:number,z:number){
  g.beveledBox([x,1.67,z],[.66,.65,.64],0xa87a50)
  for(const s of [-1,1])g.box([x+s*.22,1.67,z],[.061,.69,.69],0x634c37)
}

function port(g:Geometry,bounds:Boundaries|undefined){
  const {x,z}=landmarks.fire.anchor
  for(const [u,v,w,d] of [[-6.93,7.05,10.88,5.83],[-12.92,9.75,2.66,5.64]]){
    bounds?.rectangle(x+u-w/2,z+v-d/2,x+u+w/2,z+v+d/2)
    g.box([u,1.14,v],[w,.39,d],grey)
    for(const s of [-1,1]){
      for(let i=0;i<=Math.ceil(w);i++){
        const a=u+(w-.24)*(i/Math.ceil(w)-.5)
        g.post([a,-.74,v+s*(d/2-.13)],[a,1.1,v+s*(d/2-.13)],.177,dark)
      }
      for(let i=1;i<6;i++)g.post([u+s*(w/2-.16),-.8,v+(d-.22)*(i/6-.5)],[u+s*(w/2-.16),1.14,v+(d-.22)*(i/6-.5)],.158,steel)
    }
  }
  for(const [u,v] of [[-4.68,7.21],[-2.91,7.24]])tank(g,u,1.34,v,.76)
  for(const [u,v] of [[-13.84,11.81],[-13.1,11.77],[-12.2,12.02],[-4.03,9.08],[-3.26,9.09],[-2.51,9.09]])cargo(g,u,v)
  for(const [u,v,w,d,y,h] of [[-10.24,5.15,1.83,1.42,1.31,1.2],[-7.4,5.22,2.96,1.62,1.31,1.34],[-6.11,.78,2.2,1.91,6.26,1.85]]){
    g.box([u,y+h/2,v],[w,h,d],0xb4afa5)
    g.box([u,y+h,v],[w+.17,.131,d+.18],white)
    g.box([u,y+.45*h,v+d/2],[w*.62,h*.9,.098],dark)
    g.box([u+w/2,y+.57*h,v],[.09,h*.37,d*.46],glass)
  }
  rail(g,[-14.19,1.34,12.45],[-14.19,1.34,7.11])
  rail(g,[-1.6,1.34,4.38],[-1.6,1.34,9.8])
  for(let i=0;i<6;i++)g.box([-8.67+.51*i,2.74,5.24],[.5,.063,1.95],steel)
  // Twin cable tracks descend to the quay from the upper station.
  for(const s of [-1,1]){
    g.post([-6.11+s*.45,6.6,1.71],[-10.62+s*.45,1.38,6.52],.088,steel)
    g.post([-6.11+s*.45,7.52,1.71],[-10.62+s*.45,2.3,6.52],.027,grey)
  }
  for(let i=0;i<19;i++){
    const t=i/19
    g.box([-6.11-4.51*t,6.57-5.22*t,1.71+4.81*t],[1.12,.089,.087],dark)
  }
  g.beveledBox([-8.37,4.62,4.11],[1.11,1.29,1.08],grey)
  g.box([-8.37,4.78,4.11],[1.16,.58,1.12],glass)
  g.box([-8.37,5.32,4.11],[1.29,.11,1.2],white)
  for(const [u,v,h,reach] of [[-12.45,8.29,4.8,2.83],[-6.04,8.87,3.35,1.74]]){
    for(const s of [-1,1])for(const t of [-1,1]){
      g.post([u+s*.76,1.34,v+t*.59],[u+s*.47,h,v+t*.4],.093,steel)
      g.post([u+s*.76,1.34,v+t*.59],[u-s*.47,h,v+t*.4],.054,steel)
    }
    g.box([u,h,v],[1.47,.28,1.22],steel)
    g.box([u+.28,h+.51,v],[.92,.85,.94],white)
    g.box([u+.28,h+.54,v+.48],[.81,.44,.056],glass)
    const boom=(t:number,s:number):Point=>[u-reach*t,h+.19+1.33*t+s*.16,v+reach*t*.71]
    for(let i=0;i<9;i++)for(const s of [-1,1]){
      g.post(boom(i/9,s),boom((i+1)/9,s),.057,steel)
      g.post(boom(i/9,s),boom((i+1)/9,-s),.03,grey)
    }
    const [a,b,c]=boom(1,0)
    g.post([a,b,c],[a,b-2.37,c],.023,dark)
    g.ring([a,b-2.46,c],[.116,.14,.22],yellow)
  }
  const slope=(t:number,s:number):Point=>[-4.12+t*1.57+s*.79,1.33-.26*t,9.88+7.63*t]
  g.box([-3.33,1.09,13.69],[1.65,.22,7.95],grey,[.034,.203,0])
  for(const s of [-1,1])rail(g,slope(0,s),slope(1,s))
  bounds?.outline([slope(0,-1),slope(1,-1),slope(1,1),slope(0,1)].map(([a,b,c]):Point=>[x+a,b,z+c]))
  for(const [u,v] of [[-17.65,10.28],[-10.31,15.95],[.32,16.01]]){
    g.post([u,-.28,v],[u,.38,v],.38,steel)
    g.post([u,.32,v],[u,1.16,v],.083,dark)
    g.post([u,1.14,v],[u,1.36,v],.091,yellow)
    for(const s of [-1,1])g.post([u+s*.3,.29,v],[u,1.02,v],.039,grey)
    bounds?.circle(x+u,z+v,.38)
  }
}

function supplyBoat(site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  const g=new Geometry()
  const hull=(i:number,s:number,h:number):Point=>[i*.39-2.34,h+.26*(i/12)**5,s*(.67+.15*h)*(1-.96*(i/12)**5)]
  for(const s of [-1,1]){
    for(let i=0;i<12;i++){
      for(const [a,b,c] of [[-.42,.19,0xab4132],[.19,.77,0x344957],[.77,.9,white]])g.face(c,hull(i,s,a),hull(i,s,b),hull(i+1,s,b),hull(i+1,s,a))
      if(s===1)g.face(0xa98361,hull(i,-1,.86),hull(i,1,.86),hull(i+1,1,.86),hull(i+1,-1,.86))
      if(i%3===1)g.ring(hull(i,s,.68),[.143,.17,.37],dark)
    }
    g.box([.48,1.53,s*.59],[1.55,.41,.06],glass)
    g.box([-1.53,1.03,s*.58],[1.56,.33,.1],grey)
  }
  g.face(steel,hull(0,-1,0),hull(0,1,0),hull(0,1,.92),hull(0,-1,.92))
  g.box([.48,1.34,0],[1.89,1.08,1.16],white)
  g.box([1.44,1.55,0],[.07,.41,1],glass)
  g.box([.48,1.91,0],[2.03,.1,1.37],white)
  g.post([.32,1.94,0],[.32,2.94,0],.045,steel)
  g.post([.06,2.44,0],[.67,2.44,0],.039,white)
  const boat=g.build('Volcano supply vessel',true)
  boat.position.set(-8.37,0,11.45)
  boat.rotation.y=-.23
  site.add(boat)
  const x=landmarks.fire.anchor.x-8.37,z=landmarks.fire.anchor.z+11.45
  bounds?.rectangle(x-2.37,z-1.22,x+2.37,z+1.19)
  animate.push((t,height)=>{
    boat.position.y=height?.(x,z)??0
    boat.rotation.x=.029*Math.sin(1.38*t)
  })
}

function sign(g:Geometry){
  for(const s of [-1,1])g.post([s*1.24,.4,19],[s*1.24,3.77,19],.136,0x624027)
  for(let i=0;i<4;i++)g.beveledBox([0,1.99+i*.46,19],[3.88,.46,.21],i%2?0x855932:0x71462b)
  const alphabet:typeof glyphs={...glyphs,V:[[0,1,.35,0,.7,1]],L:[[0,1,0,0,.7,0]],
    C:[[.68,.84,.49,1,.16,1,0,.79,0,.2,.18,0,.52,0,.69,.16]],
    O:[[.17,1,0,.79,0,.2,.17,0,.51,0,.7,.2,.7,.8,.52,1,.17,1]],
    P:[[0,0,0,1,.52,1,.69,.82,.69,.61,.51,.46,0,.46]],
    S:[[.69,.82,.52,1,.14,1,0,.76,.16,.56,.56,.42,.69,.19,.51,0,.14,0,0,.14]]}
  for(const [row,word] of ['VOLCANO','OUTPOST'].entries()){
    for(let i=0;i<7;i++)for(const stroke of alphabet[word[i]]){
      const p=(j:number):Point=>[(i-3.35+stroke[j])*.46,2.81-row*.78+stroke[j+1]*.56,19.134]
      for(let j=2;j<stroke.length;j+=2)g.post(p(j-2),p(j),.034,0xffedc8)
    }
  }
}

export function volcanoOutpost(g:Geometry,hot:Geometry,site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  island(g)
  cone(g,hot,site,animate)
  facility(g,site,animate)
  port(g,bounds)
  supplyBoat(site,bounds,animate)
  sign(g)
}
