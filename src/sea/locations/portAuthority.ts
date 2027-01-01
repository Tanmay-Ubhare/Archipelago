import { Group, Mesh, MeshStandardMaterial, BoxGeometry } from 'three'
import { Geometry, randomSequence, type Point } from '../terrain/geometry'
import { addRockCluster, coastalRockPalette } from '../terrain/rockKit'
import { TreeGroveBuilder } from '../vegetation/treeKit'
import { palm, PalmGrove } from '../vegetation/tropical'
import { glyphs } from './home/homeVillage'
import type { WindUniform } from '../vegetation/foliage'
import { GroundCoverBuilder } from '../vegetation/groundCover'
import { authorityCoast, authorityFrame, authoritySource } from '../world/world'
import type { Boundaries } from '../navigation/collisions'

const cream=0xffe4bd, trim=0xffefd3, teal=0x23555a, bronze=0xbe8b48, timber=0x785032
const iron=0x22393e, tile=0xb7472b
const rocks=[0xc3d8db,0xbddce2,0x95beca,0xc4dede]

function roof(g:Geometry,x:number,y:number,z:number,width:number,depth:number,rise:number) {
  for(const side of [-1,1]) {
    const edge=z+side*depth/2
    g.face(cream,[x-width*.43,y,edge],[x-width*.43,y,z],[x-width*.43,y+rise,z])
    g.face(cream,[x+width*.43,y,edge],[x+width*.43,y,z],[x+width*.43,y+rise,z])
    g.face(tile,[x-width/2,y,edge],[x+width/2,y,edge],[x+width/2,y+rise,z],[x-width/2,y+rise,z])
    for(let i=0;i<Math.ceil(width/.22);i++){
      const u=x-width/2+.11+i*.22
      g.post([u,y+.04,edge],[u,y+rise+.04,z],.123,[tile,0xcc5d36,0xa7412a][i%3])
    }
    g.post([x-width/2,y,edge],[x+width/2,y,edge],.124,timber)
  }
  g.post([x-width*.51,y+rise+.13,z],[x+width*.51,y+rise+.13,z],.16,tile)
}

const plaza=3.5
const stone=0xd3b894, plaster=0xe4c69d, clay=0xc58461
const tiles=[0xad4834,0xb95039,0xc86044,0xbb503c,0xd16b51]

// The court is authored facing +Z, then turned west to meet the channel.
function arcade(g:Geometry,x:number,y:number,z:number,bays:number,span:number,h:number){
  const r=(span-.34)/2, spring=y+h-r-.18
  for(let i=0;i<=bays;i++){
    const u=x+i*span
    g.box([u,y+.14,z],[.52,.28,.55],stone)
    g.post([u,y+.23,z],[u,spring,z],.174,cream)
    g.box([u,spring-.09,z],[.51,.18,.53],trim)
    if(i===bays)continue
    const p=(j:number,d:number,v:number):Point=>{
      const a=j*Math.PI/14
      return [u+span/2+d*Math.cos(a),spring+d*Math.sin(a),z+v]
    }
    for(let j=0;j<14;j++){
      const a=p(j,r,.19),b=p(j+1,r,.19)
      for(const v of [-.19,.19]){
        g.face(plaster,p(j,r,v),p(j+1,r,v),[b[0],y+h,z+v],[a[0],y+h,z+v])
        g.face(j%3?cream:trim,p(j,r,v*1.09),p(j+1,r,v*1.09),p(j+1,r+.16,v*1.09),p(j,r+.16,v*1.09))
      }
      g.face(stone,a,b,p(j+1,r,-.19),p(j,r,-.19))
    }
    g.box([u,spring+(y+h-spring)/2,z],[.34,y+h-spring,.38],plaster)
  }
  g.box([x+bays*span,(spring+y+h)/2,z],[.34,y+h-spring,.38],plaster)
  g.box([x+bays*span/2,y+h,z],[bays*span+.6,.19,.62],trim)
}

function opening(g:Geometry,x:number,y:number,z:number,w:number,h:number,door=false){
  const r=w/2, tint=door?0x67402a:0x37454a
  g.box([x,y+h/2,z],[w,h,.09],tint)
  g.post([x,y+h,z-.04],[x,y+h,z+.05],r,tint)
  for(const s of [-1,1])g.box([x+s*(r+.066),y+h/2,z],[.138,h,.24],trim)
  for(let j=0;j<12;j++){
    const p=(i:number):Point=>[x+(r+.068)*Math.cos(i*Math.PI/12),y+h+(r+.068)*Math.sin(i*Math.PI/12),z+.078]
    g.post(p(j),p(j+1),.089,j===6?cream:trim)
  }
  for(let j=-2;j<=2;j++){
    const u=j*w*.18,top=h+Math.sqrt(r*r-u*u)
    g.box([x+u,y+top/2,z+.061],[door?.055:.033,top,.033],door?timber:0x697274)
  }
  if(door)g.rock([x+.16,y+.8,z+.12],[.066,.066,.066],bronze)
  else for(let j=1;j<=3;j++)g.box([x,y+h*j/3,z+.07],[w,.032,.036],0x697274)
  g.box([x,y-.06,z],[w+.45,.14,.37],trim)
}

function tiledRoof(g:Geometry,x:number,y:number,z:number,w:number,d:number,rise:number){
  const cols=Math.ceil(w/.77),rows=Math.ceil(d/.91),pitch=Math.atan2(rise,d/2)
  for(const s of [-1,1]){
    const u=x+s*(w/2-.31)
    g.face(plaster,[u,y-.07,z-d/2],[u,y-.07,z+d/2],[u,y+rise,z])
    g.box([x,y+rise/2,z+s*d/4],[w,.136,Math.hypot(d/2,rise)],tile,[s*pitch,0,0])
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const t=(j+.5)/rows
      g.box([x+w*((i+.5)/cols-.5),y+rise*(1-t)+.084,z+s*t*d/2],
        [w/cols-.006,.072,Math.hypot(d/2,rise)/rows+.019],tiles[(i*i+3*j+i*j)%5],[s*pitch,0,0])
    }
    g.box([x,y-.05,z+s*d/2],[w,.14,.14],timber)
  }
  g.post([x-w/2,y+rise+.08,z],[x+w/2,y+rise+.08,z],.11,tile)
}

function tower(g:Geometry){
  const z=-3.2
  g.box([0,9.36,z],[3.56,11.72,3.56],clay)
  for(const y of [3.74,7.21,11.17,15.13,15.42]){
    g.box([0,y,z],[4.09,.18,4.09],trim)
    g.box([0,y-.19,z],[3.85,.18,3.85],stone)
  }
  for(const a of [-1,1])for(const b of [-1,1])for(let j=0;j<27;j++){
    const w=j%2?.52:.32
    g.box([a*(1.86-w/2),3.86+j*.42,z+b*(1.47+w/2)],[w,.389,.84-w],j%3?cream:stone)
  }
  for(let i=0;i<21;i++){
    const u=1.18*Math.sin(i*7.91),y=4.35+i*.48
    g.box([u,y,z+1.79],[.42,.2,.038],0xac684b)
    g.box([1.79,y,z-u],[.038,.22,.46],0xb57455)
  }
  opening(g,0,4.09,-1.36,1.5,1.81,true)
  opening(g,0,8.36,-1.36,.73,1.13)
  for(let j=0;j<3;j++)g.box([0,3.6+j*.19,-.93-j*.16],[3.08-j*.25,.21,1.08-j*.25],cream)
  for(const s of [-1,1]){
    arcade(g,-1.61,15.48,z+s*1.61,2,1.61,2.78)
    for(let i=-6;i<=6;i++){
      g.post([i*.24,15.5,z+s*1.64],[i*.24,16.17,z+s*1.64],.052,stone)
      g.post([s*1.64,15.5,z+i*.24],[s*1.64,16.17,z+i*.24],.052,stone)
    }
    g.box([0,16.17,z+s*1.64],[3.26,.12,.19],cream)
    g.box([s*1.64,16.17,z],[.19,.12,3.26],cream)
    for(const [r,y,t,h] of [[2.14,18.34,1.59,18.87],[1.59,18.87,.62,20.68],[.62,20.68,.01,21.77]]){
      g.face(s>0?0xca5e46:tile,[-r,y,z+s*r],[r,y,z+s*r],[t,h,z+s*t],[-t,h,z+s*t])
      g.face(s>0?0x9d4134:tile,[s*r,y,z-r],[s*r,y,z+r],[s*t,h,z+t],[s*t,h,z-t])
      for(const k of [-1,1])g.post([k*r,y,z+s*r],[k*t,h,z+s*t],.046,tile)
    }
  }
  g.box([0,18.28,z],[4.05,.16,4.05],stone)
  g.post([0,21.68,z],[0,23.16,z],.041,iron)
  g.rock([0,21.79,z],[.14,.16,.14],iron)
  g.post([0,17.2,z],[0,18.21,z],.073,iron)
  g.post([0,16.75,z],[0,17.52,z],.37,bronze)
  g.post([0,16.67,z],[0,16.83,z],.51,bronze)
  g.rock([0,16.58,z],[.112,.165,.112],iron)
}

function offices(g:Geometry){
  // Rear registry and loggia run behind the freestanding tower.
  g.box([0,6.59,-7.14],[21.2,6.18,3.77],plaster)
  g.box([0,8.11,-4.62],[21.2,3.14,2.14],plaster)
  tiledRoof(g,0,9.69,-6.22,21.87,6.17,1.54)
  for(const side of [-1,1]){
    arcade(g,side<0?-10.49:1.85,plaza,-3.54,4,2.16,3.12)
    for(let j=0;j<4;j++){
      const u=side*(2.93+j*2.16)
      opening(g,u,7.12,-3.49,.94,1.38)
      opening(g,u,3.69,-5.2,1.11,1.75,j===2)
    }
  }
}

function annexes(){
  const wings=new Group()
  const west=new Geometry()
  west.box([0,6.49,-2.93],[11.14,5.98,3.76],plaster)
  west.box([0,6.61,-1.81],[11.53,.3,4.98],cream)
  arcade(west,-5.4,plaza,.44,5,2.16,3.04)
  tiledRoof(west,0,9.46,-2.94,11.84,4.42,1.23)
  for(let i=-2;i<=2;i++){
    opening(west,i*2.16,3.64,-1,1.17,1.65,true)
    opening(west,i*2.16,6.93,-1,1.02,1.47,i%2===0)
  }
  for(let i=-27;i<=27;i++)west.post([i*.201,6.74,.45],[i*.201,7.42,.45],.051,cream)
  west.box([0,7.46,.45],[11.42,.14,.27],trim)
  west.box([2.16,9.07,-.16],[2.55,.11,2.02],0x5987a8,[.22,0,0])
  const balcony=west.build('Customs balcony',true)
  balcony.rotation.y=Math.PI/2
  balcony.position.set(-7.61,0,.56)
  wings.add(balcony)
  const east=new Geometry()
  east.box([0,4.96,0],[8.74,2.92,3.32],plaster)
  tiledRoof(east,0,6.44,0,9.32,3.97,1.11)
  for(let i=-1;i<=1;i++)opening(east,i*2.35,3.69,1.68,.89,1.45,i===0)
  const lodge=east.build('Gate lodge',true)
  lodge.rotation.y=-Math.PI/2
  lodge.position.set(10.12,0,1.1)
  wings.add(lodge)
  for(const [u,v,y] of [[-10.56,6.16,7.06],[-10.04,6.16,3.93]]){
    const end=new Geometry()
    for(const s of [-1,1])opening(end,u+s*.78,y,v,.82,1.25)
    wings.add(end.build('Customs gable windows',true))
  }
  for(const s of [-1,1]){
    const side=new Geometry()
    arcade(side,-1.61,15.48,1.61,2,1.61,2.78)
    for(const y of [8.44,12.49])opening(side,0,y,1.82,.72,1.11)
    const flank=side.build('Bell gallery',true)
    flank.rotation.y=s*Math.PI/2
    flank.position.z=-3.2
    wings.add(flank)
  }
  return wings
}

function bench(g:Geometry,x:number,y:number,z:number){
  for(const s of [-1,1]){
    g.box([x+s*.89,y+.27,z],[.12,.54,.68],iron)
    g.box([x+s*.89,y+.73,z+.27],[.11,.76,.11],iron)
  }
  for(let i=-1;i<=1;i++){
    g.box([x,y+.54,z+i*.18],[2.21,.097,.164],0xa67042)
    g.box([x,y+.93+i*.17,z+.23],[2.21,.139,.09],timber)
  }
}

function courtyard(g:Geometry){
  g.box([0,1.59,-3.12],[23.9,3.58,15.28],stone)
  for(const s of [-1,1])g.box([s*6.975,1.59,6.03],[9.95,3.58,3.02],stone)
  for(let i=0;i<24;i++)for(let j=0;j<18;j++)
    if(j>=3||i<10||i>13)g.box([i-11.5,3.418,7.015-j],[.994,.164,.994],(i*41+j*13)%11===0?stone:(i+j)%3?0xefd9b7:0xe6cfac)
  for(let j=0;j<7;j++)for(let i=-9;i<=9;i++){
    const u=i*1.28+(j%2?.31:0)
    if(Math.abs(i)>1)g.box([u,.27+j*.46,7.56],[1.27,.449,.19],(i+j)%4?0xd9c1a1:0xcab18c)
  }
  for(const s of [-1,1])g.box([s*7.03,3.33,7.54],[10.22,.24,.53],trim)
  for(const s of [-1,1]){
    for(let j=0;j<=5;j++){
      const u=s*(2+j*1.95)
      g.box([u,3.91,7.53],[.37,1.04,.4],cream)
      g.box([u,4.45,7.53],[.48,.13,.51],trim)
      if(!j)continue
      for(const y of [3.61,4.31])g.box([u-s*.97,y,7.54],[1.95,.073,.088],iron)
      for(let i=1;i<10;i++)g.post([u-s*i*.195,3.61,7.55],[u-s*i*.195,4.31,7.55],.025,iron)
    }
    g.box([s*2,4.14,7.53],[.56,2.48,.61],plaster)
    g.box([s*2,5.41,7.53],[.74,.19,.76],trim)
    g.post([s*2,5.45,7.53],[s*2,5.76,7.53],.083,iron)
    g.box([s*2,5.91,7.53],[.27,.39,.27],0xffce85)
    g.box([s*2,6.16,7.53],[.46,.127,.46],iron)
    g.rock([s*2,6.27,7.53],[.14,.17,.14],iron)
    for(let i=0;i<=9;i++){
      const u=i*.18,y=5.08-.24*u*u
      g.post([s*(u+.043),1.38,7.7],[s*(u+.043),y+.25,7.7],.036,iron)
      if(i)g.post([s*(u-.137),5.08-.24*(u-.18)**2,7.7],[s*(u+.043),y,7.7],.056,iron)
    }
    for(const h of [1.69,3.05])g.box([s*.87,h,7.7],[1.7,.092,.107],iron)
    g.post([s*2.64,plaza,-1.3],[s*2.64,4.28,-1.3],.42,tile)
    g.rock([s*2.64,4.55,-1.3],[.59,.6,.59],0x69963a)
  }
  // Recess the stair behind the iron gate, down to the waterfront landing.
  for(let j=0;j<9;j++)g.box([0,2.32-.118*j,4.69+j*.345],[4,2.07-.23*j,.36],cream)
  for(let j=0;j<9;j++)g.box([2.29+j*.295,1.28-.11*j,8.43],[.32,.19,1.44],cream)
  bench(g,-4.91,plaza,6.4)
  bench(g,5.18,plaza,6.41)
  const jets=new Geometry(),z=2.21
  g.post([0,plaza+.21,z],[0,plaza+.51,z],1.79,stone)
  for(const [h,r,tint] of [[.13,2.23,stone],[.26,2.08,cream],[.55,1.79,stone],[.62,1.82,trim],[.64,1.56,0x4fa9ba]]){
    g.post([0,plaza+h-.15,z],[0,plaza+h,z],r,tint)
  }
  g.post([0,3.79,z],[0,4.05,z],1.74,stone)
  g.post([0,5.16,z],[0,5.39,z],.145,cream)
  g.post([0,4.12,z],[0,5.18,z],.21,stone)
  for(const [h,r] of [[.71,.53],[.85,.36],[1.35,.39],[1.46,.58],[1.57,.73],[1.68,.62],[1.89,.15],[2.04,.27]]){
    g.post([0,plaza+h-.115,z],[0,plaza+h,z],r,h===1.68?0x5fbac4:cream)
  }
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    const drop=(t:number):Point=>[Math.sin(a)*(.51+t*.69),1.67+.18*Math.sin(t*Math.PI)-1.06*t*t,Math.cos(a)*(.51+t*.69)]
    for(let j=0;j<8;j++)jets.post(drop(j/8),drop((j+1)/8),.024,0x9edfe7)
  }
  const spray=jets.build('Fountain cascades',false)
  spray.position.set(0,plaza,z)
  return spray
}

function waterfront(g:Geometry){
  for(const [a,b,c,d] of authoritySource.boundaries.piers){
    const along=c-a>d-b,span=along?c-a:d-b,w=along?d-b:c-a
    const n=Math.ceil(span/.32)
    const p=(u:number,y:number,v:number):Point=>along?[a+u,y,(d+b)/2+v]:[(c+a)/2+v,y,b+u]
    for(let j=0;j<n;j++)g.box(p((j+.5)*span/n,1.28,0),along?[span/n-.013,.19,w]:[w,.19,span/n-.013],
      [0xb77d4e,0xae7142,0x976337,0xb17d53][j%4])
    for(const s of [-1,1]){
      const v=s*(w/2-.14)
      g.box(p(span/2,1.02,v),along?[span,.32,.29]:[.29,.32,span],timber)
      const count=Math.ceil(span/2.3)
      for(let j=0;j<=count;j++){
        const u=.18+(span-.36)*j/count
        g.post(p(u,-1.1,v),p(u,along?2.26:1.89,v),.14,timber)
        g.ring(p(u,1.78,v),[.15,.15,.19],cream,[Math.PI/2,0,0])
        if(along&&j<count){
          const rope=(t:number)=>p(u+t*(span-.36)/count,2.14-.21*Math.sin(Math.PI*t),v)
          for(let k=0;k<7;k++)g.post(rope(k/7),rope((k+1)/7),.032,timber)
        }
      }
    }
  }
  for(const [u,v] of [[76.35,29],[69.1,40],[76.43,24.5]]){
    for(const i of [-1,0,1])g.box([u+i*.19,1.87,v],[.175,.09,2],timber)
    for(const i of [-1,1])g.box([u,1.61,v+i*.76],[.64,.5,.09],iron)
    for(const i of [0,1])g.box([u+.28,2.16+i*.2,v],[.084,.163,2],0xac7948)
  }
  for(const [u,v,y] of [[68.33,32.8,1.38],[68.42,38.43,1.38],[76,23.35,1.38],[76,22.5,1.38],[76,23,2.16],[76.24,41.2,.55],[76.24,42,.55]]){
    g.box([u,y+.37,v],[.73,.74,.73],0xb78149)
    for(const s of [-1,1]){
      g.box([u-.37,y+.37,v+s*.327],[.061,.74,.078],timber)
      g.box([u+s*.327,y+.37,v+.37],[.078,.74,.061],timber)
    }
    g.post([u-.4,y,v-.34],[u-.4,y+.74,v+.34],.046,timber)
    g.post([u-.34,y,v+.4],[u+.34,y+.74,v+.4],.046,timber)
  }
  g.post([68.73,1.36,36.98],[68.73,8.13,36.98],.061,trim)
  g.post([68.73,1.36,36.98],[68.73,2.16,36.98],.19,stone)
  const cloth=new Geometry()
  for(let j=0;j<7;j++)for(let i=0;i<6;i++){
    const p=(u:number,v:number):Point=>[.126*Math.sin(u*1.1),-.158*v-.027*u,u*.34]
    cloth.face(i<2?0x275377:j<2||j>4?tile:trim,p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1))
  }
  const flag=cloth.build('Port signal flag',false)
  flag.position.set(68.73,8.02,36.98)
  return flag
}

function portSign(){
  const g=new Geometry()
  for(const u of [-2.93,2.93])g.box([u,2.93,0],[.29,4.8,.26],timber)
  for(let i=-1;i<=1;i++)g.box([0,3.86+i*.81,.12],[8.77,.789,.24],i?timber:0x956031)
  g.beveledBox([0,3.86,.31],[8.06,1.73,.17],0xf1d49a)
  for(const u of [-3.71,3.71])for(const y of [3.23,4.49])g.post([u,y,.4],[u,y,.45],.046,iron)
  const letters:Record<string,number[][]>={...glyphs,
    P:[[0,0,0,1,.52,1,.7,.82,.7,.64,.52,.48,0,.48]],
    O:[[0,.2,0,.8,.2,1,.5,1,.7,.8,.7,.2,.5,0,.2,0,0,.2]],
    I:[[.35,0,.35,1],[.1,0,.6,0],[.1,1,.6,1]],
  }
  const word='PORT AUTHORITY',size=.526
  for(let i=0;i<word.length;i++)for(const line of letters[word[i]]??[]){
    const p=(k:number):Point=>[(i-word.length/2+.15+line[k])*size,3.86+(line[k+1]-.5)*.78,.429]
    for(let j=2;j<line.length;j+=2)g.post(p(j-2),p(j),.045,0x553a27)
  }
  const sign=g.build('Port Authority beach board',true)
  sign.position.set(71.32,0,50.51)
  sign.rotation.y=-.94
  return sign
}

function launch(bounds:Pick<Boundaries,'outline'>,x:number,z:number,patrol:boolean){
  const g=new Geometry(), length=patrol?7.8:4.81, width=patrol?2.65:1.91
  const hull=[[-.5,.76],[-.43,1],[.17,1],[.36,.77],[.47,.38],[.5,0]]
  const p=(i:number,s:number,h:number,r=1):Point=>[s*width*.5*hull[i][1]*r,h,length*hull[i][0]]
  const outline:Point[]=[]
  for(const s of [-1,1]){
    for(let i=0;i<hull.length;i++){
      const [u,,v]=p(i,s,0)
      if(s===1)outline.push([x-v,0,z+u])
      else if(i!==hull.length-1)outline.unshift([x-v,0,z+u])
      if(!i)continue
      for(const [a,b,r,t,color] of [[-.61,.18,.61,.85,tile],[.18,.96,.85,1,iron],[.96,1.08,1,1,patrol?trim:timber]])
        g.face(color,p(i-1,s,a,r),p(i,s,a,r),p(i,s,b,t),p(i-1,s,b,t))
      if(s===1)g.face(patrol?0xded9c9:0x995f35,p(i-1,-1,.94),p(i-1,1,.94),p(i,1,.94),p(i,-1,.94))
      if(patrol){
        g.post(p(i-1,s,1.08),p(i-1,s,1.55),.024,iron)
        g.post(p(i-1,s,1.55),p(i,s,1.55),.026,iron)
      }else if(i<4)g.ring(p(i,s,.64),[.265,.265,.69],0x23292a,[0,Math.PI/2,0])
    }
  }
  bounds.outline(outline,.1)
  g.face(iron,p(0,-1,-.4),p(0,1,-.4),p(0,1,1.07),p(0,-1,1.07))
  const w=width*.68,h=patrol?2.48:1.92,d=patrol?2.43:1.25
  g.beveledBox([0,(h+.86)/2,0],[w,h-.86,d],trim)
  g.box([0,h+.12,0],[w+.03,.58,d+.03],0x354c5a)
  g.box([0,h+.48,0],[w+.35,.17,d+.28],patrol?trim:tile)
  for(const s of [-1,1]){
    for(let i=-1;i<=1;i++)g.box([s*w/2,h+.14,i*d*.49],[.081,.63,.089],trim)
    g.box([s*w*.19,h+.14,d/2],[.081,.63,.089],trim)
    if(patrol){
      g.ring([s*.96,1.94,-1.29],[.296,.296,.67],tile,[0,Math.PI/2,0])
      g.post([s*.88,1.12,-2.62],[s*.88,1.7,-2.62],.085,iron)
    }
  }
  if(patrol){
    g.beveledBox([0,1.42,1.62],[1.57,.97,1.43],trim,[.17,0,0])
    g.post([0,2.94,0],[0,5.17,0],.046,trim)
    g.post([-.76,4.03,0],[.76,4.03,0],.046,trim)
    g.post([0,3.28,-.52],[0,3.48,-.52],.24,iron)
    g.post([0,3,-.52],[0,3.31,-.52],.09,iron)
  }else g.post([.49,1,-.92],[.49,2.61,-.92],.087,iron)
  const boat=g.build(patrol?'Harbour patrol launch':'Pilot tug',true)
  boat.rotation.y=-Math.PI/2
  boat.position.set(x,0,z)
  return boat
}

function tender(bounds:Pick<Boundaries,'outline'>,x:number,z:number,motor:boolean){
  const g=new Geometry(), yaw=motor?.83:-.62
  const shape:Point[]=[]
  const edge=(i:number,s:number):Point=>[s*.68*Math.sin(.32+Math.PI*.89*i/10),.39+.11*(i/10)**3,i*.39-1.95]
  for(let i=0;i<=10;i++){
    for(const s of [-1,1]){
      const a=edge(i,s)
      const corner:Point=[x+a[0]*Math.cos(yaw)+a[2]*Math.sin(yaw),0,z-a[0]*Math.sin(yaw)+a[2]*Math.cos(yaw)]
      if(s===1)shape.push(corner)
      else shape.unshift(corner)
      if(!i)continue
      const b=edge(i-1,s)
      g.face(motor?trim:timber,a,b,[b[0]*.54,-.32,b[2]],[a[0]*.54,-.32,a[2]])
      g.post(a,b,.049,motor?iron:0xc99558)
    }
    if(i){
      const deck=(k:number,s:number):Point=>[edge(k,s)[0]*.87,.24,k*.39-1.95]
      g.face(motor?cream:0x9c6845,deck(i,-1),deck(i,1),deck(i-1,1),deck(i-1,-1))
    }
  }
  bounds.outline(shape,.09)
  g.box([0,.09,-1.94],[.45,.64,.08],iron)
  if(motor){
    g.beveledBox([0,.51,.13],[1.04,.58,1.81],trim)
    g.beveledBox([0,.83,.16],[.94,.41,1.35],teal,[.17,0,0])
    g.box([0,1.1,.12],[1.09,.14,1.3],cream)
    g.box([0,.41,-2.04],[.32,.68,.36],iron)
  }else{
    for(const s of [-1,1]){
      const v=s*.51
      g.box([0,.42,v],[1.18,.1,.28],timber)
      g.beveledBox([0,.68,v],[.41,.53,.28],s>0?cream:0x305d78)
      g.post([0,.93,v],[0,1.21,v],.154,0x9c6541)
      g.rock([0,1.19,v],[.16,.118,.17],0x523c27)
      for(const k of [-1,1])g.post([k*.18,.83,v],[k*.25,.59,v+.16],.073,0xab754e)
    }
  }
  const boat=g.build(motor?'Cabin tender':'Two-person rowing boat',true)
  boat.position.set(x,0,z)
  boat.rotation.y=yaw
  return boat
}

function officer(g:Geometry,x:number,y:number,z:number){
  for(const s of [-1,1]){
    g.post([x,y+.1,z+s*.12],[x,y+.83,z+s*.085],.088,iron)
    g.box([x-.04,y+.061,z+s*.12],[.28,.135,.15],iron)
    g.post([x,y+1.25,z+s*.22],[x-.06,y+.84,z+s*.27],.069,0x295172)
  }
  g.beveledBox([x,y+1.05,z],[.33,.58,.45],0x224567)
  g.box([x-.17,y+1.25,z],[.043,.19,.113],trim)
  g.post([x,y+1.35,z],[x,y+1.62,z],.148,0xae744a)
  g.post([x-.05,y+1.61,z],[x-.05,y+1.67,z],.205,iron)
  g.post([x,y+1.67,z],[x,y+1.75,z],.188,trim)
}

export function dialTime(local:Date){
  return (local.getHours()%12)*60+local.getMinutes()+local.getSeconds()/60
}

export function portAuthority(bounds: Pick<Boundaries, 'outline' | 'shore'>, wind: WindUniform = { value: 0 }, low = false) {
  const g=new Geometry(bounds)
  const grove=new TreeGroveBuilder(low)
  const cover=new GroundCoverBuilder(low)
  const {x,z,outline,height}=authorityCoast
  const random=randomSequence(28135)
  const shore=outline.map(([u,v]):Point=>[u,.045,v])
  bounds.shore(shore)
  const profiles=[[1.05,-.88],[1,.045],[.972,.25],[.914,.51],[.89,1.83],[.857,3.06],[.823,height]]
  const rings=profiles.map(([r,y],j)=>shore.map(([u,,v]):Point=>{
    const a=x+(u-x)*r,b=z+(v-z)*r
    // Lower the sand beneath the landing and the inset stair.
    const cap=a<82&&Math.abs(b-z)<5?1.09:a<78&&Math.abs(b-z)<11?.58:height
    return [a,Math.min(cap,y+(j>2&&j<6?random()*.17:0)),b]
  }))
  for(let i=0;i<shore.length;i++){
    const next=(i+1)%shore.length
    const colours=[0xf0d8ab,0xffefb4,0xfff4c8,0x9e7f63,0xb99773,0x80a643]
    for(let j=0;j<profiles.length-1;j++)
      g.face(colours[j],rings[j][i],rings[j][next],rings[j+1][next],rings[j+1][i])
    g.face(0x80a643,rings[6][i],rings[6][next],[x,height,z])
    const [u,,v]=shore[i]
    if(i%4===0 && (u>87||Math.abs(v-z)>12.5)){
      const r=.42+random()*.68
      addRockCluster(g,u+(x-u)*.06,.20,v+(z-v)*.06,r,random,coastalRockPalette)
    }
    if(i%2===0 && (u>83||Math.abs(v-z)>12.4)){
      const [gx,gy,gz]=rings[6][i]
      cover.grass.clump([gx,gy-.02,gz],.8+random()*.4,random,low?1:2)
      if(random()<.3)cover.fern([gx+(x-gx)*.05,gy-.02,gz+(z-gz)*.05],.72+random()*.3,random)
      if(random()<.25)cover.flower([gx+(x-gx)*.08,gy-.01,gz+(z-gz)*.08],.9,random)
    }
  }

  const civic=new Geometry()
  tower(civic)
  offices(civic)
  const spray=courtyard(civic)
  const flag=waterfront(g)
  officer(g,75.23,1.38,34.31)
  officer(g,83.16,plaza,31.43)
  const boats=[launch(bounds,70.96,29.97,true),launch(bounds,70.5,43.15,false),
    tender(bounds,83.4,57.15,false),tender(bounds,54,44.51,true)]
  const palms=new PalmGrove(wind)
  for(const [u,y,v,h,a] of [[78.6,3.32,26.5,4.29,1],[78.82,3.32,43.12,4.64,-.74],
    [81.54,3.3,42.53,4.85,.4],[81.9,2.64,21.3,5.49,-1.32],[93.9,3.26,40.3,6.57,1.73],
    [73.91,1.16,52.23,4.69,1.14]])palm(palms,[u,y,v],h,a,.98)
  for(const [i,[u,v,h]] of [[85,21.42,5.3],[90,21.92,6],[95.55,25.5,5.67],[96.1,31,5.05],
    [96.2,38.8,5.41],[95.51,44.78,6.77],[91.67,47.73,6.11],[86.3,48.6,5.6]].entries()){
    grove.add(u,3.03,v,h,i%2?'wide':'tall',2800+i*67,i%4)
  }
  for(let i=0;i<36;i++){
    const u=81.45+i%18*.61,v=i<18?22.13:47.48
    const y=3.04
    cover.bush([u,y-.22,v],1.18,i%4,random)
    cover.flower([u,y+.2,v+.17],1.13,random)
  }
  // Low stone plinths support both gable ends where the masonry meets the slope.
  for(const [a,b,w,d] of [[85.57,23.07,12.2,1.11],[84.12,46.82,9.25,.72]]){
    g.box([a,2.73,b],[w,1.54,d],stone)
    g.box([a,3.41,b],[w+.12,.18,d+.19],cream)
  }
  // Flowering climbers on the gables, with larger pink sprays above the eastern path.
  for(const [u,v,y,r] of [[79.39,45.15,6.14,1.7],[78.78,24.54,6.63,1.81],[86.1,48.61,7.37,2.04]]){
    for(let j=0;j<46;j++){
      const a=random()*Math.PI*2,t=Math.sqrt(random())
      const p:Point=[u-.24*random(),y+.55*t*Math.sin(a)-Math.pow(t,5)*1.25,v+r*t*Math.cos(a)]
      g.rock(p,[.39,.36,.38],j%2?0x668d31:0x799a3b)
      g.rock([p[0]-.29,p[1]+.16,p[2]+.08],[.162,.147,.16],j%3?0xdf5981:0xff9ca6)
    }
  }
  cover.bush([73.78,1.09,52.8],1.17,1,random)
  cover.flower([73.67,1.45,52.96],1.21,random)
  for(const [u,v,r] of [[78.87,48.64,1.34],[83.16,52.76,1.82],[88.9,53.16,1.15],[75.59,23.1,.91],[68.71,49.72,.64]]){
    g.rock([u,.14,v],[r,r*1.48,r*.99],0x928370,[.19,v,.23])
  }

  const clocks=new Group()
  for(const a of [0,Math.PI]){
    const face=new Group()
    face.position.set(0,13.14,-3.2+1.86*Math.cos(a))
    face.rotation.y=a
    const dial=new Geometry()
    dial.post([0,0,-.04],[0,0,.11],1.11,bronze)
    dial.post([0,0,.1],[0,0,.145],.995,trim)
    for(let j=0;j<12;j++){
      const t=j*Math.PI/6
      dial.box([.828*Math.sin(t),.828*Math.cos(t),.15],[j%3?.053:.098,j%3?.11:.19,.04],iron,[0,0,-t])
    }
    dial.post([0,0,.145],[0,0,.29],.083,bronze)
    face.add(dial.build('Clock dial',false))
    clocks.add(face)
  }
  const ironMat=new MeshStandardMaterial({color:iron,roughness:.52})
  const handShape=new BoxGeometry()
  const hands=clocks.children.map(face=>Array.from({length:2},(_,i)=>{
    const pivot=new Group(),length=i?.78:.55
    const hand=new Mesh(handShape,ironMat)
    hand.scale.set(i?.063:.097,length,.051)
    hand.position.set(0,length*.39,.19+i*.045)
    pivot.add(hand)
    face.add(pivot)
    return pivot
  }))

  const p=new Geometry()
  for(const u of [-3.61,3.61])for(const v of [-1.19,1.03]){
    p.post([u,1.32,v],[u,5.52,v],.121,timber)
    p.post([u,4.48,v],[u*.79,5.4,v],.085,timber)
    p.box([u,1.49,v],[.38,.27,.38],rocks[1])
  }
  p.box([0,5.44,0],[7.68,.29,2.52],timber)
  roof(p,0,5.57,0,7.93,3.38,.85)
  p.beveledBox([0,3.52,-.68],[6.84,3.18,.24],timber)
  p.beveledBox([0,3.52,-.49],[6.43,2.91,.22],bronze)
  p.box([0,3.62,-.35],[6.22,2.73,.08],teal)
  p.beveledBox([0,1.98,-.13],[7.16,.24,1.48],timber)
  for(const u of [-3.45,3.45]){
    p.post([u,4.68,.57],[u,5.41,.57],.044,iron)
    p.post([u,4.49,.57],[u,4.85,.57],.103,0xffc25e)
    p.post([u,4.83,.57],[u,4.91,.57],.149,iron)
    p.beveledBox([u,2.21,.07],[.66,.41,.55],teal)
    p.box([u,2.28,.35],[.29,.066,.023],bronze)
  }
  for(const side of [-1,1]){
    for(let j=0;j<=12;j++){
      const a=Math.PI*j/12
      p.beveledBox([3.61*side,4.12+1.12*Math.sin(a),-.08+1.12*Math.cos(a)],
        [.42,.27,.42],trim,[-a,0,0])
    }
    for(const v of [-1.2,1.04])p.beveledBox([3.61*side,2.81,v],[.4,2.7,.42],cream)
  }
  const pavilion=p.build('Career timeline veranda',true)
  pavilion.rotation.y=-Math.PI/2
  pavilion.scale.setScalar(.58)
  pavilion.position.set(authoritySource.focus.x,.6,authoritySource.focus.z)
  pavilion.visible=false
  const island=g.build('Port Authority Island',true)
  const hall=civic.build('Clock court and registry',true)
  hall.add(annexes(),clocks,spray)
  hall.position.set(85,0,35)
  hall.rotation.y=-Math.PI/2
  island.add(hall,pavilion,flag,portSign(),...boats,palms.build('Quayside palms',true),
    grove.build('Port Authority trees',wind,true).group,cover.build('Port Authority ground cover',wind,true))
  const local=new Date()
  return {island,pavilion,update(time:number,heightAt:(x:number,z:number)=>number){
    for(const boat of boats){
      const {x,z}=boat.position
      const site=authorityFrame.point(x,z)
      boat.position.y=.74*heightAt(site.x,site.z)
      boat.rotation.z=.012*Math.sin(time*1.48+z)
    }
    spray.scale.y=1+.035*Math.sin(time*4)
    local.setTime(Date.now())
    const minute=dialTime(local)
    for(const [hourHand,minuteHand] of hands) {
      hourHand.rotation.z=-minute*Math.PI/360
      minuteHand.rotation.z=-minute*Math.PI/30
    }
    flag.rotation.y=.72+.14*Math.sin(time*1.9)+.023*Math.sin(time*5)
  }}
}
