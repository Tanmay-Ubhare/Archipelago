import { Group } from 'three'
import { Geometry, type Point } from '../terrain/geometry'
import type { Boundaries } from '../navigation/collisions'
import type { WindUniform } from '../vegetation/foliage'
import { glyphs } from './home/homeVillage'
import { labSource } from '../world/world'
import { surveyLandscape, bankY, summit } from './surveyLandscape'

const teal=0x22545a, iron=0x283744, plaster=0xf1e5cf
const brass=0xd7a358, wood=0x835332, rail=0x775039, ash=0x978674
const limestone=0xd5bfa0, pale=0xead6b7, base=summit+.68
const x=62,z=-42,spring=base+5.81
const tau=Math.PI*2

function rotunda(g:Geometry){
  const octagon=(r:number,y:number,i:number):Point=>[x+r*Math.sin((i+.5)*tau/8),y,z+r*Math.cos((i+.5)*tau/8)]
  const band=(lo:number,hi:number,r:number,color:number)=>{
    for(let i=0;i<8;i++){
      g.face(color,octagon(r,lo,i),octagon(r,hi,i),octagon(r,hi,i+1),octagon(r,lo,i+1))
      for(const y of [lo,hi])g.face(color,octagon(r,y,i),octagon(r,y,i+1),octagon(r-.61,y,i+1),octagon(r-.61,y,i))
    }
  }
  band(base,base+.51,5.28,ash)
  band(base+.49,base+5.19,5.09,limestone)
  band(base+2.74,base+2.95,5.23,pale)
  band(base+5.08,base+5.41,5.38,ash)
  band(base+5.38,spring,5.26,0x807e76)
  g.post([x,spring-.36,z],[x,spring+.01,z],4.99,0x494e52)
  for(let i=0;i<8;i++){
    const a=i*tau/8
    const part=(u:number,h:number,v:number,w:number,d:number,b:number,c:number)=>
      g.box([x+v*Math.sin(a)+u*Math.cos(a),base+h,z+v*Math.cos(a)-u*Math.sin(a)],[w,d,b],c,[0,a,0])
    part(0,3.98,4.73,.92,1.26,.16,ash)
    part(0,3.98,4.826,.62,.94,.058,iron)
    part(-.04,4.01,4.863,.46,.76,.034,0x394957)
    part(0,3.36,4.85,1.01,.13,.26,pale)
    for(const [u,h] of [[-1.4,1.05],[1.25,1.68],[1.31,4.35],[-1.14,3.67]]){
      part(u,h+.17*Math.sin(i*3+u),4.715,.56,.22,.078,i%2?0xba9f7b:0xc6ae8d)
      part(u-.05,h+.23+.17*Math.sin(i*3+u),4.72,.65,.045,.082,pale)
    }
  }
  g.box([x,base+1.17,z+4.83],[1.49,2.34,.32],wood)
  for(let j=-3;j<=3;j++)g.box([x+j*.193,base+1.12,z+5],[.176,2.22,.066],j%2?0x976442:0x845236)
  g.post([x-.49,base+1.08,z+5.03],[x-.49,base+1.08,z+5.17],.063,brass)
  for(const s of [-1,1])g.box([x+s*.87,base+1.14,z+4.93],[.31,2.28,.58],pale)
  g.box([x,base+2.37,z+5.04],[2.34,.31,1.01],plaster)
  // One-storey annex with a shallow hipped metal roof.
  g.box([68.09,base+1.54,-43.78],[4.19,3.08,4.32],limestone)
  g.box([68.09,base+3.07,-43.78],[4.65,.21,4.8],ash)
  for(const s of [-1,1]){
    g.face(0x88847d,[65.77,base+3.16,-43.78+s*2.4],[70.41,base+3.16,-43.78+s*2.4],[68.09,base+4.22,-43.78])
    g.face(0x716e6b,[68.09+s*2.32,base+3.16,-46.18],[68.09+s*2.32,base+3.16,-41.38],[68.09,base+4.22,-43.78])
  }
  g.box([67.33,base+1.11,-41.59],[1.23,2.22,.16],ash)
  g.box([67.33,base+1.03,-41.48],[1,2.06,.11],0x57524d)
  g.box([69.18,base+1.85,-41.59],[1.27,.96,.17],ash)
  g.box([69.18,base+1.85,-41.47],[1.02,.71,.091],teal)
  for(const u of [66.76,69.65]){
    g.post([u,base,-40.64],[u,base+.92,-40.64],.36,wood)
    for(const h of [.17,.71])g.post([u,base+h,-40.64],[u,base+h+.068,-40.64],.38,iron)
  }
}

function telescope(){
  const dome=new Geometry()
  const r=4.95, gap=.258
  // Slice parallel to the telescope, keeping the opening the same width over the crown.
  const cap=(a:number,b:number,radius=r):Point=>[radius*Math.sin(b),
    radius*Math.cos(b)*Math.sin(a),radius*Math.cos(b)*Math.cos(a)]
  const colors=[0xe4e5e3,0xedebe2,0xd6dadd,0xe2e5e6,0xf4efe1]
  for(const s of [-1,1]){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/12,h=a+Math.PI/12
      for(let j=0;j<5;j++){
        const b=s*(gap+j*(Math.PI/2-gap)/5),c=s*(gap+(j+1)*(Math.PI/2-gap)/5)
        dome.face(colors[(i+2*j)%5],cap(a,b),cap(h,b),cap(h,c),cap(a,c))
      }
      // Dark inner runners and projecting ivory shutter cheeks.
      for(const [b,c,tint] of [[.205,.254,iron],[.254,.4,0xf9f6ec]]){
        const radius=tint===iron?r+.21:r+.39
        dome.face(tint,cap(a,s*b,radius),cap(h,s*b,radius),cap(h,s*c,radius),cap(a,s*c,radius))
        for(const v of [b,c]){
          const inner=(u:number):Point=>[radius*Math.sin(s*v),r*.91*Math.sin(u)*Math.cos(v),r*.91*Math.cos(u)*Math.cos(v)]
          dome.face(tint===iron?iron:0xc2c5c5,cap(a,s*v,radius),cap(h,s*v,radius),inner(h),inner(a))
        }
      }
      if(i>=8&&s===1)dome.face(0xbec5c9,cap(a,-gap),cap(a,gap),cap(h,gap),cap(h,-gap))
    }
    dome.box([s*1.69,.24,4.83],[1.32,.45,.38],plaster)
  }
  for(let i=0;i<32;i++){
    const a=i*tau/32
    dome.box([4.95*Math.sin(a),.16,4.95*Math.cos(a)],[.986,.34,.16],0xe5e4dc,[0,a,0])
  }
  // A dark lining behind the slit keeps the white shell distinct from the tube.
  for(let i=0;i<12;i++){
    const a=i*Math.PI/12,b=(i+1)*Math.PI/12
    for(const s of [-1,1]){
      const side=(t:number,v:number):Point=>[s*1.2,4.64*Math.sin(t)*v,4.64*Math.cos(t)*v]
      dome.face(iron,side(a,1),side(b,1),side(b,0))
    }
    if(i>7)dome.face(iron,cap(a,-gap,4.69),cap(b,-gap,4.69),cap(b,gap,4.69),cap(a,gap,4.69))
  }
  dome.post([0,0,0],[0,1.08,0],.42,iron)
  const hood=dome.build('Porcelain survey dome',true,.61)
  hood.position.set(x,spring,z)
  const mount=new Group()
  mount.position.y=1.04
  const tube=new Geometry()
  const barrel=(a:number,b:number,r:number,tint:number)=>tube.post([0,0,a],[0,0,b],r,tint)
  barrel(-1.41,7.06,.624,0xd8d8d2)
  for(const [a,b,r,tint] of [[-1.61,-.88,.76,iron],[-.39,.8,.81,ash],[1.24,1.5,.674,iron],
    [3.16,3.52,.71,iron],[4.27,4.61,.67,0x72777c],[5.7,6.01,.709,iron],
    [6.66,7.12,.79,0x626567],[7.12,7.19,.66,iron],[7.19,7.22,.53,0x427183]])barrel(a,b,r,tint)
  tube.post([-.11,.15,7.22],[-.11,.15,7.24],.145,0xe2fcff)
  for(const s of [-1,1]){
    tube.post([s*.69,0,0],[s*1.04,0,0],.46,brass)
    tube.post([s*.82,-.33,1.47],[s*.82,-.33,3.56],.113,ash)
  }
  mount.add(tube.build('Equatorial refractor',true,.36))
  hood.add(mount)
  return {hood,aim(heading:number,elevation:number,k=1){
    hood.rotation.y+=(heading-hood.rotation.y)*k
    mount.rotation.x+=(-elevation-mount.rotation.x)*k
  }}
}

function fence(g:Geometry,a:Point,b:Point){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.42)
  const p=(t:number,h:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])+h,a[2]+t*(b[2]-a[2])]
  for(let j=0;j<=n;j++)g.post(p(j/n,-.06),p(j/n,1.07),j%4&&j!==n ? .038 : .077,rail)
  g.post(p(0,1.06),p(1,1.06),.084,wood)
  g.post(p(0,.14),p(1,.14),.047,rail)
}

function walk(g:Geometry){
  const rim=[[63.3,-35.43],[59.34,-35.43],[55.23,-38.09],[55.23,-44.46],
    [58.15,-47.38],[67.8,-47.38],[71.08,-44.33],[71.08,-38.72],[68,-35.43],[65.55,-35.43]]
  for(let i=0;i<rim.length;i++){
    const [u,v]=rim[i],[w,d]=rim[(i+1)%rim.length]
    g.face(pale,[x,base,z],[u,base,v],[w,base,d])
    g.face(limestone,[u,summit-.15,v],[w,summit-.15,d],[w,base,d],[u,base,v])
    if(i!==rim.length-1)fence(g,[u,base,v],[w,base,d])
  }
  // The lower flight turns along the face of the cliff at the landing.
  const mid=(base+bankY)/2
  for(let i=0;i<14;i++){
    const h=(base-mid)*(i+1)/14
    for(const flight of [0,1]){
      const y=(flight?mid:bankY)+h
      const u=flight?64.42:58.56+i*.36,v=flight?-30.69-i*.35:-29.46
      g.box([u,(y+bankY-.45)/2,v],flight?[2.14,y-bankY+.13,.36]:[.37,y-bankY+.13,2.14],limestone)
      g.box([u,y-.092,v],flight?[2.22,.184,.37]:[.38,.184,2.22],i%3?pale:0xdfc9ac)
    }
  }
  g.box([64.42,(mid+bankY)/2,-29.46],[2.16,mid-bankY,2.16],limestone)
  g.box([64.42,mid-.1,-29.46],[2.21,.2,2.21],pale)
  for(const s of [-1,1]){
    const v=-29.46+s*1.04,u=64.42+s*1.04
    fence(g,[58.4,bankY+.12,v],[63.38,mid,v])
    fence(g,[u,mid,-30.49],[u,base,-35.43])
  }
  fence(g,[63.38,mid,-28.42],[65.46,mid,-28.42])
  fence(g,[65.46,mid,-28.42],[65.46,mid,-30.5])
  for(const [u,v,color] of [[56.34,-40.91,0x60778a],[56.47,-41.77,0xc9b943],
    [59.33,-36.44,0x995035],[69.24,-38.53,0x4d8c94]]){
    for(const s of [-1,1]){
      g.post([u+s*.118,base,v],[u+s*.072,base+.77,v],.083,iron)
      g.post([u+s*.2,base+1.24,v],[u+s*.24,base+.82,v+.14],.066,0xb97e52)
    }
    g.beveledBox([u,base+1,v],[.42,.59,.31],color)
    g.post([u,base+1.3,v],[u,base+1.6,v],.147,0xbc885b)
    g.rock([u,base+1.61,v],[.17,.132,.166],0x49382b)
  }
  // Public telescope, map easel and supply chest.
  for(let j=0;j<3;j++){
    const a=j*tau/3
    g.post([58.47+.42*Math.sin(a),base,-36.33+.42*Math.cos(a)],[58.47,base+1.06,-36.33],.045,iron)
  }
  g.post([58.93,base+.93,-36.59],[57.81,base+1.48,-36.08],.115,plaster)
  g.post([57.96,base+1.41,-36.14],[57.78,base+1.49,-36.06],.151,iron)
  for(const u of [67.47,68.94])g.post([u,base,-38.46],[u,base+1.34,-38.46],.073,wood)
  g.box([68.21,base+1.23,-38.46],[2.12,.14,1.24],wood,[.45,0,0])
  g.box([68.21,base+1.312,-38.42],[1.96,.043,1.06],plaster,[.45,0,0])
  for(let j=0;j<6;j++){
    const v=.26*Math.sin(j*2.7)
    g.box([67.55+j*.257,base+1.35-v*.48,-38.42+v],[.26,.032,.37],j%2?0x72a8a3:0x89a560,[.45,0,0])
  }
  g.beveledBox([69.52,base+.41,-39.81],[1.05,.82,.73],wood)
}

function crossing(g:Geometry){
  const [west,north,east,south]=labSource.boundaries.piers[0]
  const d=south-north
  for(let i=0;i<26;i++){
    const v=north+(i+.5)*d/26,y=1.27+Math.max(0,5-i)*.068
    g.box([52,y,v],[east-west,.2,d/26-.016],[0xa8744b,0xb48154,0x9f6943,0xc18e5c][i%4])
    for(const u of [west+.29,east-.29])g.post([u,y+.094,v],[u,y+.112,v],.033,iron)
  }
  for(const u of [west+.15,east-.15]){
    g.box([u,1.054,(north+south)/2],[.27,.27,d],rail)
    for(let i=0;i<5;i++){
      const v=south-.23-i*(d-.46)/4
      g.post([u,-1,v],[u,1.98,v],.139,wood)
      g.ring([u,1.65,v],[.141,.141,.133],limestone,[Math.PI/2,0,0])
    }
  }
  const p=(t:number,v:number,h:number):Point=>[49.6+8.27*t,bankY+h+3.59*t*(1-t),-31.44+v]
  for(let i=0;i<24;i++){
    const t=(i+.5)/24
    g.box(p(t,0,0),[.349,.154,1.99],i%3?0xac794a:0xbd905c,[0,0,Math.atan(.434*(1-2*t))])
    for(const s of [-1,1]){
      const v=s*.906
      for(const h of [-.18,1.18])g.post(p(i/24,v,h),p((i+1)/24,v,h),h<0?.15:.095,rail)
      if(i%4===0||i===23){
        const u=i===23?1:i/24
        g.post(p(u,v,-.28),p(u,v,1.29),.095,wood)
      }
    }
  }
  // Narrow spur from the landing to the western end of the bridge.
  g.face(0xe6bf7a,[49.48,bankY+.027,-31.35],[50.44,bankY+.027,-31.51],
    [52.74,bankY+.027,-27.55],[51.06,bankY+.027,-27.42])
  const path=[[34,-26.4],[38,-27.32],[42.6,-28.25],[45.2,-29.78],[48,-31.19],[49.75,-31.44]]
  for(let j=1;j<path.length;j++){
    const p=(i:number,s:number):Point=>[path[i][0],bankY+.023,path[i][1]+s*(.89+.12*Math.cos(i))]
    g.face(0xeac280,p(j-1,-1),p(j-1,1),p(j,1),p(j,-1))
  }
}

function sign(){
  const g=new Geometry()
  for(const s of [-1,1]){
    g.box([s*2.33,1.65,0],[.29,3.52,.27],wood)
    g.box([s*2.33,3.42,0],[.32,.095,.3],0xa77749)
  }
  for(const h of [1.34,1.96,2.58])g.beveledBox([0,h,.221],[6.09,.61,.25],h===1.96?0x815134:0x946239)
  const letters:Record<string,number[][]>={...glyphs,
    O:[[0,.19,0,.81,.19,1,.51,1,.7,.81,.7,.19,.51,0,.19,0,0,.19]],
    S:[[.7,.83,.54,1,.14,1,0,.82,0,.62,.7,.38,.7,.18,.55,0,.15,0,0,.16]],
    V:[[0,1,.35,0,.7,1]],
  }
  const label='OBSERVATORY'
  for(let j=0;j<label.length;j++)for(const line of letters[label[j]]){
    const p=(i:number):Point=>[(j-5.35+line[i])*.49,1.96+(line[i+1]-.5)*.72,.369]
    for(let i=2;i<line.length;i+=2)g.post(p(i-2),p(i),.041,plaster)
  }
  for(const s of [-1,1])for(const h of [1.34,2.58])
    g.post([s*2.81,h,.341],[s*2.81,h,.381],.047,iron)
  const board=g.build('Observatory trail sign',true)
  board.rotation.y=-.49
  board.position.set(41.91,bankY,-24.62)
  return board
}

export function observatory(bounds:Pick<Boundaries,'outline'>,wind:WindUniform,low=false){
  const {terrain,update}=surveyLandscape(bounds,wind,low)
  const g=new Geometry()
  crossing(g)
  walk(g)
  rotunda(g)
  const {hood,aim}=telescope()
  const desk=new Geometry()
  desk.beveledBox([0,3.46,-.57],[6.6,3.26,.38],wood)
  desk.beveledBox([0,3.46,-.38],[6.36,3.04,.1],brass)
  desk.box([0,3.46,-.31],[6.21,2.92,.065],iron)
  desk.beveledBox([0,1.85,.17],[6.92,.3,1.86],wood)
  for(const u of [-2.7,2.7])desk.post([u,.98,.13],[u,1.8,.13],.14,teal)
  const pavilion=desk.build('Observatory instrument desk',true)
  pavilion.scale.setScalar(.61)
  pavilion.position.set(x,base-.59,z)
  pavilion.userData.aim=(index:number,count:number,dt:number,reduced:boolean)=>{
    const a=index*tau/Math.max(1,count)
    aim(.41+.55*Math.sin(a),.51+.21*Math.cos(a),reduced?1:1-Math.exp(-6*dt))
  }
  pavilion.userData.park=()=>aim(.28,.53)
  pavilion.userData.park()
  const island=g.build('Eastern observatory',true)
  island.add(terrain,sign(),hood,pavilion)
  return {island,pavilion,terrain,update}
}
