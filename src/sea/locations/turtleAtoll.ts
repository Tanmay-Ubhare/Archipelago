import type { Group } from 'three'
import type { Boundaries } from '../navigation/collisions'
import { Geometry, type Point } from '../terrain/geometry'
import { landmarks } from '../world/geography'
import { glyphs } from './home/homeVillage'

type Motion = (time:number,heightAt?:(x:number,z:number)=>number)=>void
const origin=landmarks.atoll.anchor
const tau=Math.PI*2, timber=0x805137, pine=0xc48c57, dark=0x492f26, ivory=0xfff1ce
const teal=0x34727a, red=0xe45634, brass=0xffbc49, angle=-.73
const boards=[0xc58e58,0xc08a56,0xb87e4d,0xca965f]
const straw=[0xe9b760,0xffda89,0xeec471,0xd89f52]

function frame(x:number,z:number,yaw:number){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return (u:number,h:number,v:number):Point=>[x+c*u+s*v,h,z-s*u+c*v]
}
type Frame=ReturnType<typeof frame>
function footprint(bounds:Boundaries|undefined,p:Frame,w:number,d:number){
  const corners=[p(-w/2,0,-d/2),p(w/2,0,-d/2),p(w/2,0,d/2),p(-w/2,0,d/2)]
  bounds?.outline(corners.map(([x,y,z]):Point=>[origin.x-x,y,origin.z-z]))
}

function deck(g:Geometry,bounds:Boundaries|undefined,x:number,z:number,yaw:number,w:number,d:number,y:number,rails=false){
  const p=frame(x,z,yaw), n=Math.ceil(d/.21), count=Math.ceil(d/1.38)
  footprint(bounds,p,w,d)
  for(let i=0;i<n;i++)g.box(p(0,y-.061,d*((i+.5)/n-.5)),[w,.12,d/n-.008],boards[i%4],[0,yaw,0])
  for(const s of [-1,1]){
    const u=s*(w/2-.08)
    g.box(p(u,y-.18,0),[.14,.17,d+.05],timber,[0,yaw,0])
    for(let i=0;i<=count;i++){
      const v=(d-.14)*(i/count-.5)
      g.post(p(u,-1.48,v),p(u,y+(rails ? .53 : .12),v),.068,timber)
      g.post(p(u,y-.39,v),p(u,y-.32,v),.073,dark)
    }
    if(rails)for(const h of [.22,.45])g.post(p(u,y+h,-d/2),p(u,y+h,d/2),.034,pine)
  }
  return p
}

function path(g:Geometry,bounds:Boundaries|undefined,x:number,z:number,X:number,Z:number,y=1.04,w=1.2,rails=true){
  return deck(g,bounds,(x+X)/2,(z+Z)/2,Math.atan2(X-x,Z-z),w,Math.hypot(X-x,Z-z),y,rails)
}

function ladder(g:Geometry,x:number,z:number,y:number,yaw:number){
  const p=frame(x,z,yaw)
  for(const s of [-1,1])g.post(p(s*.23,y+.12,0),p(s*.23,-.21,.46),.033,timber)
  for(let i=0;i<5;i++)g.post(p(-.23,y-i*.2,.04+i*.08),p(.23,y-i*.2,.04+i*.08),.029,pine)
}

function hut(g:Geometry,bounds:Boundaries|undefined,x:number,z:number,main=false){
  const w=main?3.18:1.78,d=main?2.38:1.56,h=main?2.62:2.36
  const p=deck(g,bounds,x,z,angle,w+.54,d+(main?1.38:.79),1.06,true)
  const box=(u:number,y:number,v:number,a:number,b:number,c:number,color:number)=>
    g.box(p(u,y,v),[a,b,c],color,[0,angle,0])
  const front=d/2-.22
  box(0,(1.06+h)/2,-.22,w,h-1.06,d,main?0xf5d7a4:timber)
  for(let i=0;i<=Math.floor(w/.108);i++){
    const u=i*.108-w/2
    if(!main)box(u,1.71,front,.098,1.27,.045,boards[i%4])
  }
  for(const s of [-1,1]){
    for(const v of [front,front-d])box(s*w/2,(1+h)/2,v,.095,h-1,.095,timber)
    for(let i=0;i<10;i++)if(!main)box(s*w/2,1.71,front-(i+.5)*d/10,.04,1.27,d/10-.01,boards[i%4])
    box(s*(w/2+.03),1.94,-.22,.06,.72,.96,dark)
    for(let i=-1;i<=1;i++)box(s*(w/2+.067),1.94,-.22+i*.29,.025,.6,.25,teal)
    if(main){
      box(s*.99,1.98,front+.04,.85,.79,.075,timber)
      for(const j of [-1,1])box(s*.99+j*.18,1.98,front+.084,.32,.65,.03,teal)
    }
    box(s*.32,1.73,front+.05,.072,1.33,.09,timber)
    g.post(p(s*w/2,1.5,front+.04),p(s*w/2,1.5,front+(main ? .87 : .57)),.034,pine)
  }
  box(0,1.71,front+.03,.61,1.28,.06,dark)
  g.box(p(.47,1.68,front+.21),[.48,1.23,.05],pine,[0,angle-.78,0])
  // Split each hip into individual bundles with a ragged overlapping skirt.
  const a=w/2+.39,b=d/2+.41,r=main ? .65 : .1
  const corners=[[-a,-b],[a,-b],[a,b],[-a,b]]
  for(let j=0;j<4;j++){
    const [u,v]=corners[j],[U,V]=corners[(j+1)%4]
    const n=Math.ceil(Math.hypot(U-u,V-v)*10)
    const edge=(t:number,k:number,drop:number)=>{
      const i=u+(U-u)*t,l=v+(V-v)*t
      return p(i*(1-k)+i/a*r*k,h+.09+k*(main?1.35:1.02)-drop,l*(1-k)-.22)
    }
    for(let i=0;i<n;i++){
      const f=i/n,t=(i+1)/n,drop=.11+.057*Math.cos(i*13+j)
      g.face(straw[(i+j)%4],edge(f,0,0),edge(t,0,0),edge(t,1,0),edge(f,1,0))
      g.face(straw[(i+j+3)%4],edge(f,0,0),edge(t,0,0),edge(t,0,drop),edge(f,0,drop))
    }
  }
  if(main)box(0,h+1.44,-.22,1.39,.09,.11,straw[2])
}

function lamp(g:Geometry,x:number,z:number,y:number){
  g.post([x,y,z],[x,y+1.57,z],.055,timber)
  g.post([x,y+1.48,z],[x+.29,y+1.48,z],.031,timber)
  g.post([x+.24,y+1.47,z],[x+.24,y+1.25,z],.015,dark)
  g.rock([x+.24,y+1.18,z],[.083,.122,.083],brass)
  for(const h of [1.08,1.28])g.box([x+.24,y+h,z],[.17,.044,.17],dark)
}

function crew(g:Geometry,x:number,y:number,z:number,shirt:number){
  for(const s of [-1,1]){
    g.post([x+s*.047,y,z],[x+s*.04,y+.26,z],.033,0x354f60)
    g.post([x+s*.095,y+.41,z],[x+s*.12,y+.25,z+.047],.026,0xca8554)
  }
  g.rock([x,y+.345,z],[.104,.154,.077],shirt)
  g.rock([x,y+.545,z],[.083,.1,.082],0xb87347)
  g.rock([x,y+.61,z],[.093,.056,.098],dark)
}

function station(g:Geometry,bounds?:Boundaries){
  hut(g,bounds,0,0,true)
  for(const [x,z] of [[-6.85,-7.1],[-9.65,-3.66],[-7.65,.71]])hut(g,bounds,x,z)
  path(g,bounds,-6.16,-6.46,-1.35,-1.1)
  path(g,bounds,-4.53,-4.98,-7.65,-1.64,1.03)
  path(g,bounds,-8.93,-3.04,-7.31,-1.35,1.02)
  path(g,bounds,-7.31,-1.35,-7.43,-.13,1.01)
  ladder(g,-6.48,.97,1.1,.9)
  path(g,bounds,1.03,-1.34,1.79,-2.34)
  const info=deck(g,bounds,1.8,-3.42,angle,3,2.21,1.055,true)
  for(const s of [-1,1]){
    const u=s*.65
    for(const i of [-1,1])g.post(info(u+i*.58,1.06,-.89),info(u+i*.58,2.52,-.89),.035,timber)
    g.box(info(u,2.06,-.89),[1.18,.88,.057],ivory,[0,angle,0])
    for(let i=0;i<6;i++)g.rock(info(u-.36+i%3*.35,2.22-Math.floor(i/3)*.31,-.85),[.117,.084,.024],[teal,0x65a9ad,0x8da245][i%3],[0,angle,.43])
    g.box(info(u,1.44,-.51),[1.08,.075,.43],pine,[0,angle,0])
    for(const i of [-1,1])g.post(info(u+i*.45,1,-.51),info(u+i*.45,1.44,-.51),.038,timber)
    g.box(info(u,1.5,-.49),[.35,.032,.25],ivory,[0,angle+.25,0])
  }
  crew(g,1.4,1.06,-3.21,teal)
  crew(g,-1.17,1.06,.86,red)
  path(g,bounds,1.43,1,8.09,6.72,1,1.27)
  path(g,bounds,8.12,6.69,2.19,12.69,.97,1.29)
  deck(g,bounds,8.99,6.44,.79,1.5,2.41,1)
  for(const [x,z] of [[2,12.32],[7.96,5.83],[1.06,-4.59]])lamp(g,x,z,1)
  for(const s of [-1,1]){
    g.post([9.45+s*.49,.94,6.36],[9.45+s*.49,2.26,6.36],.055,timber)
    g.box([9.45+s*.23,1.27,6.3],[.4,.52,.4],s<0?pine:teal)
  }
  for(let i=0;i<3;i++)g.post([9.61+i*.1,1,6.68],[9.65+i*.1,1.94,6.68],.038,0x324e5c)
  g.box([9.45,2.23,6.36],[1.18,.098,.59],straw[1],[.24,0,0])
  crew(g,2.27,1,1.71,red)
  // Low floating pontoons and the steps down from the station.
  path(g,bounds,-2.24,2.52,-4.75,6.45,.65,1.18,false)
  path(g,bounds,-7.55,3.95,-1.47,9.31,.64,1.25,false)
  path(g,bounds,-5.13,6.16,-8.72,9.62,.63,1.13,false)
  path(g,bounds,-2.24,3.59,-3.96,2.16,.64,1.18,false)
  const p=frame(-1.25,1.4,angle)
  for(let i=0;i<7;i++)g.box(p(0,1.01-i*.066,i*.236),[.96,.09,.245],boards[i%4],[0,angle,0])
  for(const s of [-1,1])for(const h of [.91,1.42])g.post(p(s*.45,h,0),p(s*.45,h-.39,1.46),.043,timber)
  ladder(g,-1.2,3.63,.69,.48)
  g.ring([-1.96,.86,4.78],[.22,.22,.22],red,[0,.54,0])
  for(const [x,z,color] of [[-4,5.54,teal],[-6.55,4.83,red],[-7,4.49,ivory],[-3.55,7.62,ivory],[-3.84,7.49,0xe28d54]])crew(g,x,.65,z,color)
}

function hammock(g:Geometry,x:number,z:number,X:number,Z:number){
  const p=(i:number,s:number):Point=>{
    const t=i/12,b=Math.sin(t*Math.PI)
    return [x+t*(X-x),1.72-.52*b+.08*s*s*b,z+t*(Z-z)+s*.25*b]
  }
  for(let i=0;i<12;i++)for(let j=-2;j<2;j++){
    const a=j/2,b=a+.5
    g.face([red,brass,ivory,red][j+2],p(i,a),p(i+1,a),p(i+1,b),p(i,b))
  }
}

function beach(g:Geometry,bounds?:Boundaries){
  for(const [x,z,r,h] of [[-.39,-15.19,1.13,2.18],[.78,-15,.74,1.2],[-2.77,-13,.74,.99],
    [2.66,-15,.79,1.26],[9.19,-6,.6,.78],[-12.6,-1.72,.84,1.12],[-13.61,-.12,.39,.42],
    [13.71,4.3,1.04,1.21],[12.84,5.79,.63,.69],[2.85,15.1,.69,.71],[-2.99,13.46,.42,.47]]){
    g.rock([x,.48,z],[r,h,r*.86],0xb59979,[.12,x,.19])
    g.rock([x-r*.72,.44,z+r*.61],[r*.57,h*.54,r*.52],0xc8af8d)
    if(r>.5)bounds?.circle(origin.x-x,origin.z-z,r*.94)
  }
  hammock(g,-1.21,11.54,.15,11.46)
  hammock(g,11.46,3.65,13,2.44)
  for(const [x,z,a] of [[2.89,-12.36,-.38],[10.84,-3.62,-.86]]){
    const p=frame(x,z,a)
    for(const s of [-.35,.35]){
      g.box(p(s,.88,.16),[.48,.086,.91],ivory,[0,a,0])
      g.box(p(s,1.01,-.47),[.48,.085,.51],ivory,[.57,a,0])
      for(const u of [-.23,.23])g.box(p(s+u,.81,.1),[.046,.1,1.11],timber,[0,a,0])
    }
  }
  path(g,bounds,.91,-12,.58,-9,.78,.81,false)
  crew(g,3.94,.21,-9.58,teal)
  for(const [x,z,flag] of [[5.43,-9.58,0xff9235],[7.8,-9.23,0x347bc1]]){
    const p=frame(x,z,angle)
    for(const s of [-1,1]){
      for(const k of [-1,1])g.post(p(.68*s,.54,.68*k),p(.68*s,1.29,.68*k),.034,timber)
      for(let i=0;i<=12;i++){
        const u=i*.11-.66
        g.post(p(u,.74,s*.68),p(u,1.17,s*.68),.009,0x967451)
        g.post(p(s*.68,.74,u),p(s*.68,1.17,u),.009,0x967451)
      }
      for(const h of [.82,1.02,1.17]){
        g.post(p(-.68,h,s*.68),p(.68,h,s*.68),.01,timber)
        g.post(p(s*.68,h,-.68),p(s*.68,h,.68),.01,timber)
      }
    }
    g.post([x-.96,.55,z],[x-.96,1.98,z],.022,timber)
    g.face(flag,[x-.96,1.97,z],[x-.62,2.01,z+.08],[x-.62,1.82,z+.08],[x-.96,1.77,z])
    for(let i=0;i<9;i++)g.rock([x+.28*Math.cos(i*2.4),.79,z+.31*Math.sin(i*3.7)],[.075,.105,.075],ivory)
  }
  const p=frame(1.08,13.79,-.14)
  for(const s of [-1,1])g.box(p(.78*s,1.13,0),[.14,1.24,.13],timber,[0,-.14,0])
  g.beveledBox(p(0,1.56,.066),[2.09,.72,.125],timber,[0,-.14,0])
  const letters:typeof glyphs={...glyphs,L:[[0,1,0,0,.7,0]],O:[[.16,0,0,.2,0,.8,.16,1,.54,1,.7,.8,.7,.2,.54,0,.16,0]]}
  const title='TURTLE ATOLL'
  for(let i=0;i<title.length;i++)for(const line of letters[title[i]]??[]){
    const pt=(j:number)=>p((i-5.85+line[j])*.157,1.435+.25*line[j+1],.14)
    for(let j=2;j<line.length;j+=2)g.post(pt(j-2),pt(j),.012,ivory)
  }
  g.ring([-1.85,.81,14.02],[.27,.27,.46],red,[Math.PI/2,0,0])
  for(let i=0;i<4;i++)g.box([-1.85+.27*Math.cos(i*tau/4),.82,14.02+.27*Math.sin(i*tau/4)],[.09,.08,.099],ivory)
  for(const [x,z] of [[1.58,1.51],[-4.21,-5.67]]){
    g.post([x,1,z],[x,2.31,z],.036,timber)
    const rim=(a:number):Point=>[x+.62*Math.cos(a),2.15,z+.62*Math.sin(a)]
    for(let i=0;i<12;i++)g.face(straw[i%2],[x,2.46,z],rim(i*tau/12),rim((i+1)*tau/12))
  }
}

function vessels(site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  for(const [x,z,yaw,length,width,kind] of [
    [-9.1,5.8,-.84,3.79,1.97,2],[-6.18,9.27,-.84,3.86,1.32,1],
    [-4.24,3.47,.88,1.59,.66,0],[-2.45,6.1,.88,1.64,.67,0],
  ]){
    const g=new Geometry(), cat=kind===2, beam=cat ? .43 : width
    footprint(bounds,frame(x,z,yaw),width,length)
    for(const u of cat?[-.76,.76]:[0]){
      const hull=(i:number,s:number,h:number):Point=>[u+s*beam*[.44,.5,.49,.37,.035][i],h+(i===4 ? .09 : 0),length*(i/4-.5)]
      const top=kind ? .42 : .24
      for(let i=0;i<4;i++)for(const s of [-1,1]){
        g.face(0xf9f7e7,hull(i,s,top),hull(i+1,s,top),hull(i+1,s*.64,-.17),hull(i,s*.64,-.17))
        g.face(0x50808a,hull(i,-1,.09),hull(i,1,.09),hull(i+1,1,.09),hull(i+1,-1,.09))
        g.post(hull(i,s,top),hull(i+1,s,top),.026,ivory)
        g.post(hull(i,s*.88,.161),hull(i+1,s*.88,.161),.023,teal)
      }
      g.face(ivory,hull(0,-1,top),hull(0,1,top),hull(0,.64,-.16),hull(0,-.64,-.16))
      if(!kind)for(const v of [-.43,0,.43])g.box([0,.2,v],[.58,.049,.15],pine)
    }
    if(cat){
      g.box([0,.39,-.14],[1.57,.13,2.84],ivory)
      g.beveledBox([0,.61,-.23],[1.19,.49,1.6],0xfdf9e9)
      g.box([0,.74,-.23],[1.207,.19,1.63],0x2c495b)
      g.box([0,.91,-.23],[1.29,.11,1.71],ivory)
      g.post([0,.91,.31],[0,4.46,.31],.033,ivory)
      g.post([0,1.29,.31],[0,1.29,-1.42],.078,0x34597c)
      for(const v of [-1.61,1.61])for(const s of [-1,1])g.post([0,4.38,.31],[s*.76,.42,v],.01,0x55636b)
    }else if(kind){
      for(const v of [-1.16,-.49,.25,.92]){
        g.beveledBox([0,.38,v],[1.06,.19,.28],0x38a5ab)
        for(const s of [-1,1])g.post([s*.52,.36,v],[s*.52,1.22,v],.024,ivory)
      }
      for(const s of [-1,1])g.box([s*.32,1.23,-.12],[.69,.081,2.84],ivory,[0,0,-s*.16])
    }
    const boat=g.build(cat?'Survey catamaran':kind?'Reef launch':'Tender',true)
    boat.position.set(x,0,z)
    boat.rotation.set(0,yaw,0,'YXZ')
    site.add(boat)
    animate.push((t,wave)=>{
      boat.position.y=wave?.(origin.x-x,origin.z-z)??0
      boat.rotation.z=.027*Math.sin(t*1.6+x)
      boat.rotation.x=.018*Math.cos(t*1.9+z)
    })
  }
}

function turtle(site:Group,animate:Motion[],x:number,z:number,yaw:number,size:number){
  const body=new Geometry()
  const shell=(i:number,r:number,y:number):Point=>[Math.sin(i*tau/12)*r*.44,y,Math.cos(i*tau/12)*r*.56]
  for(let i=0;i<12;i++){
    const a=shell(i,1,.016),b=shell(i+1,1,.016),c=shell(i+1,.59,.168),d=shell(i,.59,.168)
    body.face([0x76943b,0x8ba64a,0x658335][i%3],a,b,c,d)
    body.face(i%2?0x506e2f:0x627e39,d,c,[0,.22,0])
    body.face(0xcfc479,a,b,[0,-.129,0])
    body.post(a,b,.017,0xc4c779)
    body.post(a,d,.009,0x486332)
    body.post(d,c,.009,0xa5b757)
  }
  body.post([0,0,.42],[0,.034,.68],.092,0x79994a)
  body.rock([0,.049,.697],[.127,.118,.168],0x92ae58)
  for(const s of [-1,1]){
    body.rock([s*.103,.091,.761],[.022,.021,.019],dark)
    body.rock([s*.31,-.008,-.438],[.11,.052,.19],0x809e46,[0,-s*.68,0])
  }
  const animal=body.build('Green sea turtle',true)
  animal.scale.setScalar(size)
  site.add(animal)
  for(const s of [-1,1]){
    const fin=new Geometry()
    const tip:Point=[s*.52,-.13,-.29]
    fin.face(0x86a54f,[0,0,.08],[s*.34,.055,.061],tip,[s*.18,-.028,-.13])
    fin.face(0xa7b960,[0,0,.08],[s*.18,-.028,-.13],tip,[0,0,-.1])
    const flipper=fin.build('Foreflipper',true)
    flipper.position.set(s*.31,0,.25)
    animal.add(flipper)
    animate.push(t=>{flipper.rotation.z=s*.51*Math.sin(1.76*t+x)})
  }
  animal.position.set(x,-.08,z)
  animate.push((t,wave)=>{
    const u=x+.29*Math.sin(t*.39+z),v=z+.18*Math.cos(t*.46+x)
    animal.position.set(u,(wave?.(origin.x-u,origin.z-v)??0)-.095+.052*Math.sin(t*1.19+x),v)
    animal.rotation.y=yaw+.24*Math.sin(t*.59+x)
  })
}

function nursery(g:Geometry,bounds?:Boundaries){
  const p=frame(6.17,-.54,angle)
  const edge=(i:number,y:number)=>{
    const a=i*tau/80
    const curve=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.59)
    return p(2.02*curve(Math.cos(a)),y,2.46*curve(Math.sin(a)))
  }
  const rim:Point[]=[]
  for(let i=0;i<80;i++){
    const h=i%5===0 ? .74 : .58
    g.post(edge(i,-1.38),edge(i,h),i%5===0 ? .052 : .029,timber)
    for(const level of [.19,.51])g.post(edge(i,level),edge(i+1,level),.024,pine)
    if(i%5===0){
      const [x,y,z]=edge(i,0)
      rim.push([origin.x-x,y,origin.z-z])
    }
  }
  bounds?.outline(rim)
  for(const [x,z,y] of [[5.29,-9.42,.8],[5.67,-9.62,.8],[7.56,-9.14,.8],[7.99,-9.44,.8],
    [6.12,-7.9,.78],[6.53,-7.43,.75],[7.39,-7.54,.77],[7.94,-6.85,.71],
    [5.73,-7.33,.63],[5.41,-6.89,.46],[5.85,-6.52,.27],[5.64,-6.28,.12],[2.49,13.11,.78]]){
    const point=frame(x,z,Math.sin(x*6)*.73)
    g.rock(point(0,y+.033,0),[.106,.069,.128],0x506137)
    g.rock(point(0,y+.036,.14),[.041,.038,.05],0x73884a)
    for(const s of [-1,1])for(const k of [-1,1])
      g.rock(point(s*.107,y+.024,k*.068),[.075,.023,.038],0x657e3d,[0,s*k*.57,0])
  }
}

function reef(site:Group,g:Geometry,animate:Motion[]){
  for(const [x,z,r] of [[-13.1,6,1.41],[-6.34,12.7,.91],[3.39,5.1,1.29],[6.86,12.11,1.38],[8.56,9.16,.64],[-6.96,0,.46]]){
    for(let i=0;i<10;i++){
      const a=i*2.4,u=x+r*Math.cos(a)*i/10,v=z+r*Math.sin(a)*i/10
      g.rock([u,-1.14,v],[.49,.35,.47],0x827f70)
      if(i%3===0){
        for(let j=0;j<3;j++)g.rock([u+.13*Math.sin(j*3),-.86+j*.13,v],[.39-j*.06,.088,.33-j*.04],j%2?0xe9c070:0xdacf8b)
      }else{
        const color=[0xe37869,0xf4c358,0xb472a1,0x76b592][i%4]
        for(let j=-2;j<=2;j++){
          const end:Point=[u+j*.108,-.59-.043*Math.abs(j),v+.17*Math.sin(i+j)]
          g.post([u,-.98,v],end,.032,color)
          for(const s of [-1,1])g.post(end,[end[0]+s*.069,end[1]+.135,end[2]+s*.049],.016,color)
        }
      }
    }
  }
  for(const [x,z,color] of [[-2,-8,teal],[9.39,10.32,brass],[-11.65,8.23,0x47879e],[-5,11.83,teal],[3.8,6.56,0x60a7b9]]){
    const school=new Geometry()
    for(let i=0;i<9;i++){
      const u=i*.21-.8,v=.42*Math.sin(i*5.1),h=.106*Math.sin(i*3.81)
      school.rock([u,h,v],[.111,.046,.044],color)
      school.face(color,[u-.08,h,v],[u-.17,h+.061,v],[u-.17,h-.061,v])
    }
    const fish=school.build('Lagoon shoal',false)
    site.add(fish)
    animate.push(t=>{
      const a=t*.43+x
      fish.position.set(x+.84*Math.sin(a),-.45+.071*Math.sin(2*a),z+.64*Math.cos(a))
      fish.rotation.y=a
    })
  }
}

export function turtleAtoll(site:Group,g:Geometry,bounds:Boundaries|undefined,animate:Motion[]){
  site.rotation.y=Math.PI
  station(g,bounds)
  beach(g,bounds)
  vessels(site,bounds,animate)
  nursery(g,bounds)
  reef(site,g,animate)
  for(const [x,z,yaw,size] of [[1.17,3.01,2.13,1.04],[-4.52,-3.58,-1.19,.78],[-4.25,-1.34,1.94,.61],
    [-1.49,-7.74,1.32,.69],[5.82,-.22,1.95,.69],[7.19,-1.38,-1.84,.68],[-11.41,3.79,.58,.48]])
    turtle(site,animate,x,z,yaw,size)
}
