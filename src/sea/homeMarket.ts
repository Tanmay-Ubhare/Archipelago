import { Geometry, randomSequence, type Point } from './geometry'
import type { Boundaries } from './collisions'
import { glyphs } from './homeVillage'

const lime=0xffefd1, sandstone=0xd9bd96, chalk=0xf7dfb8, oak=0x825134, walnut=0x563823
const iron=0x344047, blue=0x387882, clay=0xc35834, gold=0xffbe4a, sea=0x263e47
const floor=2.24
const stone=[0xd4bda2,0xc4ab91,0xe1cbac,0xdac4a6]
const tiles=[0xc75833,0xe07a45,0xd56b40,0xc86239,0xe58a55]

// Houses face the basin (-Z). The back lane is visible through the gateway.
function cottage(g:Geometry,x:number,z:number,w:number,d:number,h:number,plaster:number,
  style:'bakery'|'fruit'|'shed'|'house'|'balcony',gable=false){
  const e=floor+h, depth=z+d/2, rise=(gable?w:d)*.33
  const trim=style==='fruit'?oak:blue
  g.box([x,floor+h/2,depth],[w,h,d],plaster)
  for(const [y,t] of [[floor+.17,.36],[e-.13,.19]])g.box([x,y,depth],[w+.12,t,d+.12],sandstone)
  const run=(gable?w:d)/2+.32,span=(gable?d:w)+.64
  const at=(u:number,v:number,y:number):Point=>gable?[x+v,y,depth+u]:[x+u,y,depth+v]
  for(const s of [-1,1]){
    const end=s*(span/2-.32)
    g.face(plaster,at(end,-run+.32,e-.02),at(end,run-.32,e-.02),at(end,0,e+rise))
    g.face(clay,at(-span/2,s*run,e-.14),at(span/2,s*run,e-.14),at(span/2,0,e+rise),at(-span/2,0,e+rise))
    const n=Math.ceil(span/.22)
    for(let i=0;i<n;i++){
      const u=span*((i+.5)/n-.5)
      g.post(at(u,0,e+rise),at(u,s*run,e-.14),.119,tiles[(i*7+Math.floor(i/3))%5])
    }
    for(let j=1;j<8;j++){
      const r=j/8,y=e+rise-(rise+.14)*r+.105
      g.post(at(-span/2,s*run*r,y),at(span/2,s*run*r,y),.027,0xa5492b)
    }
  }
  g.post(at(-span/2,0,e+rise+.1),at(span/2,0,e+rise+.1),.16,clay)
  if(h>4){
    const a=x+w*.27,b=depth+.41
    g.box([a,e+rise,b],[.56,1.98,.54],sandstone)
    g.box([a,e+rise+.95,b],[.71,.19,.71],chalk)
    g.box([a,e+rise+1.05,b],[.44,.04,.47],iron)
  }
  function windowBay(u:number,y:number,flowers:boolean){
    g.box([u,y,z-.035],[1.21,1.55,.13],chalk)
    g.box([u,y,z-.115],[.96,1.33,.09],sea)
    g.box([u,y,z-.17],[.075,1.37,.06],oak)
    g.box([u,y+.22,z-.17],[.96,.075,.06],oak)
    for(const s of [-1,1]){
      g.box([u+s*.69,y,z-.12],[.34,1.4,.13],trim)
      for(let i=0;i<7;i++)g.box([u+s*.69,y-.54+i*.18,z-.2],[.31,.043,.05],0x244d53)
    }
    g.box([u,y-.77,z-.18],[1.38,.14,.38],sandstone)
    if(!flowers)return
    g.box([u,y-.65,z-.36],[1.24,.27,.34],oak)
    for(let j=-3;j<=3;j++){
      g.rock([u+j*.17,y-.48,z-.39],[.17,.17,.17],0x5d983c)
      g.rock([u+j*.17,y-.33+.07*Math.sin(j*4),z-.47],[.105,.11,.095],j%2?0xff6782:gold)
    }
  }
  if(h>4){
    const count=w>6?3:2
    for(let i=0;i<count;i++)windowBay(x+w*((i+.5)/count-.5),e-1.46,i!==1&&style!=='balcony')
    g.box([x,e-2.69,z-.065],[w,.13,.18],sandstone)
    if(style==='balcony'){
      g.box([x,e-2.44,z-.5],[w-.34,.21,1.08],oak)
      g.box([x,e-1.48,z-.99],[w-.3,.11,.11],walnut)
      for(let j=0;j<14;j++)g.box([x+(w-.46)*(j/13-.5),e-2,z-.99],[.061,1,.061],walnut)
    }
  }
  for(const s of [-1,1]){
    for(const y of h>4?[floor+1.46,e-1.45]:[floor+1.46]){
      g.box([x+s*(w/2+.035),y,depth],[.13,1.38,1.18],sandstone)
      g.box([x+s*(w/2+.114),y,depth],[.09,1.12,.89],sea)
      g.box([x+s*(w/2+.16),y,depth],[.06,1.14,.075],oak)
    }
    for(let i=0;i<5;i++)g.box([x+s*(w/2-.16),floor+.61+i*.43,z-.04],[i%2?.42:.29,.39,.14],sandstone)
  }
  const stall=style==='bakery'||style==='fruit'
  const door=x-w*.27
  g.box([door,floor+1.16,z-.11],[1.46,2.32,.26],sandstone)
  for(let i=-3;i<=3;i++)g.box([door+i*.158,floor+1.05,z-.26],[.151,2.1,.09],i%2?oak:0x996139)
  g.rock([door+.38,floor+1,z-.35],[.071,.071,.071],gold)
  g.box([door,floor+.08,z-.37],[1.55,.16,.9],stone[2])
  if(!stall){windowBay(x+w*.22,floor+1.53,false);return}
  const center=x+w*.14, width=w*.57
  g.box([center,floor+1.35,z-.095],[width,2.25,.18],walnut)
  for(let i=0;i<11;i++){
    const u=center+width*((i+.5)/11-.5)
    const tint=i%2?lime:style==='fruit'?0xea8a35:0x4494a6
    g.box([u,floor+2.58,z-.79],[width/11, .09,1.8],tint,[-.33,0,0])
    g.box([u,floor+2.18,z-1.63],[width/11,.26,.095],tint)
    g.post([u-width/22,floor+2.04,z-1.63],[u+width/22,floor+2.04,z-1.63],.081,tint)
  }
  for(const s of [-1,1])g.post([center+s*width*.49,floor,z-1.53],[center+s*width*.49,floor+2.3,z-1.53],.057,oak)
  for(let j=-1;j<=1;j++){
    const u=center+width*j/3
    g.box([u,floor+.43,z-.88],[width/3-.04,.84,.97],oak)
    for(let k=0;k<3;k++)g.box([u,floor+.25+k*.23,z-1.39],[width/3-.05,.17,.06],0xbd884e)
    for(let i=0;i<9;i++)g.rock([u+(i%3-1)*.22,floor+.93+(i===4?.16:0),z-.89+.23*(Math.floor(i/3)-1)],
      [.156,.145,.154],[0x95b53e,0xef6435,0xffbe48][j+1])
  }
}

function gateway(g:Geometry){
  const x=-5.25,z=10.6,r=1.97,spring=floor+2.04
  for(const side of [-1,1]){
    g.box([x+side*2.56,floor+2.52,z],[1.2,5.04,1.54],chalk)
    for(let i=0;i<5;i++)g.box([x+side*2.2,floor+.212+i*.41,z-.09],[.48,.39,1.76],stone[i%4])
  }
  for(let j=0;j<19;j++){
    const a=j*Math.PI/19,b=(j+1)*Math.PI/19
    const pt=(t:number,d:number,v:number):Point=>[x+d*Math.cos(t),spring+d*Math.sin(t),z+v]
    const top=(t:number,v:number):Point=>[x+r*Math.cos(t),floor+5.04,z+v]
    for(const s of [-1,1]){
      g.face(chalk,pt(a,r,s*.76),pt(b,r,s*.76),top(b,s*.76),top(a,s*.76))
      g.face(stone[j%4],pt(a,r,s*.81),pt(b,r,s*.81),pt(b,r+.46,s*.81),pt(a,r+.46,s*.81))
    }
    g.face(stone[j%4],pt(a,r,-.81),pt(b,r,-.81),pt(b,r,.81),pt(a,r,.81))
  }
  g.box([x,floor+5.12,z],[6.4,.28,1.67],sandstone)
  for(let j=-3;j<=3;j++)g.beveledBox([x+j*.96,floor+5.61,z-.38],[.54,.79,.78],lime)
  const u=x+3.05
  g.box([u,floor+3.52,z],[1.77,7.04,1.9],lime)
  for(const s of [-1,1])for(const t of [-1,1])g.box([u+s*.76,floor+7.78,z+t*.8],[.22,1.68,.22],sandstone)
  g.post([u,floor+7.4,z],[u,floor+8.52,z],.34,0xb98031)
  for(let j=0;j<4;j++){
    const p=(i:number):Point=>[u+1.8*Math.cos(i*Math.PI/2+.785),floor+8.62,z+1.8*Math.sin(i*Math.PI/2+.785)]
    const tip:Point=[u,floor+10,z]
    g.face(clay,p(j),p(j+1),tip)
    const a=p(j),b=p(j+1)
    for(let k=0;k<12;k++){
      const t=k/12
      g.post([a[0]+t*(b[0]-a[0]),a[1],a[2]+t*(b[2]-a[2])],tip,.061,tiles[k%5])
    }
  }
}

function cargo(g:Geometry,x:number,y:number,z:number,barrel=false){
  if(barrel){
    g.post([x,y,z],[x,y+.97,z],.41,oak)
    for(const h of [.12,.48,.85])g.post([x,y+h,z],[x,y+h+.069,z],.425,iron)
    return
  }
  g.box([x,y+.43,z],[.88,.86,.88],0xb67e43)
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      g.box([x+s*.44,y+.43,z+t*.44],[.09,.91,.09],oak)
      g.box([x+s*.44,y+.43+t*.37,z],[.1,.12,.94],oak)
      g.box([x,y+.43+t*.37,z+s*.44],[.94,.12,.1],oak)
    }
    g.post([x-.4,y+.07,z+s*.46],[x+.4,y+.79,z+s*.46],.063,oak)
  }
}

function pedestrian(g:Geometry,x:number,z:number,coat:number,angle:number,skin:number){
  const c=Math.cos(angle),s=Math.sin(angle)
  const at=(u:number,y:number,v=0):Point=>[x+c*u+s*v,floor+y,z-s*u+c*v]
  for(const d of [-1,1]){
    g.post(at(.095*d,.76),at(.12*d,.41,-.12*d),.078,iron)
    g.post(at(.12*d,.41,-.12*d),at(.135*d,.08,-.21*d),.067,iron)
    g.box(at(.135*d,.057,-.21*d-.06),[.15,.12,.26],walnut,[0,angle,0])
    g.post(at(.18*d,1.21),at(.26*d,.98,.09*d),.077,coat)
    g.post(at(.26*d,.98,.09*d),at(.26*d,.76,.18*d-.09),.054,skin)
  }
  g.beveledBox(at(0,1),[.39,.58,.27],coat,[0,angle,0])
  g.post(at(0,1.27),at(0,1.44),.082,skin)
  g.rock(at(0,1.5),[.155,.186,.168],skin)
  g.rock(at(0,1.61,.025),[.172,.123,.175],walnut)
  g.post(at(0,1.69),at(0,1.75),.221,lime)
  g.post(at(0,1.73),at(0,1.84),.141,lime)
}

function promenade(g:Geometry){
  const random=randomSequence(83)
  // The paving turns uphill to meet the working boathouse and the back lane.
  g.box([-12.14,1.02,8.78],[2.29,2.36,9.5],stone[1])
  for(let i=0;i<12;i++){
    g.box([-11.14,1.08,4.42+i*.78],[.35,2.29,.77],stone[i%4])
    g.box([-12.12,floor-.074,4.42+i*.78],[2.25,.15,.77],stone[(i+1)%4])
  }
  for(let j=0;j<4;j++)for(let i=0;i<3;i++)
    g.box([-12.93+i*.764,.28+j*.53,3.98],[.75,.51,.17],stone[(i+j)%4])
  for(let i=0;i<5;i++){
    const z=4.27+i*.98
    g.post([-11.18,floor,z],[-11.18,3.04,z],.094,oak)
    if(i)g.post([-11.18,2.91,z-.98],[-11.18,2.91,z],.043,walnut)
  }
  g.box([1.5,1.17,16.38],[25,2.08,6.12],0xd5bb93)
  for(let i=0;i<4;i++)g.box([-4.73,floor-.034,13.9+i*.71],[3.46,.086,.69],stone[i])
  pedestrian(g,5.33,7.12,0x377e85,-1.22,0xc9885b)
  pedestrian(g,-6.71,7.38,0x486a9a,1.32,0x995b3a)
  pedestrian(g,-11.89,5.34,0xbc5841,.61,0xe4aa7c)
  g.box([2, .88,9.65],[26,2.6,7.7],stone[1])
  for(let j=0;j<4;j++)for(let i=0;i<20;i++){
    const u=-10.35+i*1.3
    g.box([u,.2+j*.53,5.76],[1.285,.515,.24],stone[(i+j)%4])
  }
  for(let i=0;i<30;i++){
    const x=-11+(i+.5)*26/30
    g.box([x,floor-.076,5.92],[.85,.19,.68],stone[i%4])
    for(let j=0;j<12;j++){
      const z=6.55+j*.61
      g.box([x,floor-.05,z],[.862,.1,.602],random()<.32?stone[Math.floor(random()*4)]:0xead4b4)
    }
  }
  for(const x of [-9,-3.1,1.4,5.9,13.92]){
    g.post([x,floor,6.22],[x,4.93,6.22],.077,iron)
    g.post([x,floor,6.22],[x,2.91,6.22],.14,iron)
    g.post([x,4.92,6.22],[x,5.18,5.88],.058,iron)
    g.post([x,5.18,5.88],[x,5,5.56],.058,iron)
    g.box([x,4.77,5.56],[.29,.44,.29],0xffd77a)
    for(const h of [4.54,5])g.box([x,h,5.56],[.4,.082,.4],iron)
    for(const s of [-1,1])g.box([x+s*.14,4.78,5.42],[.037,.49,.037],iron)
  }
  for(const [a,b,n] of [[-10.8,-7.2,2],[-3.34,7.31,5],[10.6,14.8,2]]){
    for(let j=0;j<=n;j++){
      const x=a+(b-a)*j/n
      g.post([x,floor,5.97],[x,3.08,5.97],.115,oak)
      if(!j)continue
      const point=(t:number):Point=>[x-t*(b-a)/n,2.99-.25*Math.sin(Math.PI*t),5.97]
      for(let k=0;k<7;k++)g.post(point(k/7),point((k+1)/7),.032,walnut)
    }
  }
  for(const x of [9,-5.32])for(let i=0;i<5;i++)
    g.box([x,1.98-i*.26,5.55-i*.34],[2.62,.34,.37],stone[i%4])
  for(let i=0;i<8;i++)g.box([15.23+i*.37,2.08-i*.25,7.75],[.4,.36,2.1],stone[i%4])
  for(const [x,z] of [[-8,7],[-2.2,6.9],[-1.22,7],[12.3,8.7],[13.2,8.4],[12.8,7.5],[4.2,8.9]])cargo(g,x,floor,z,x===-8||x===13.2)
}

// Split the stone deck into voussoirs. The channel arch leaves full mast clearance.
function bridge(g:Geometry,bounds:Boundaries|undefined,x:number,z:number,endX:number,endZ:number,rise:number){
  const dx=endX-x,dz=endZ-z,len=Math.hypot(dx,dz)
  const point=(t:number,h:number,v:number):Point=>[x+dx*t-v*dz/len,h,z+dz*t+v*dx/len]
  const top=(t:number)=>1.51+rise*Math.sin(t*Math.PI)
  const under=(t:number)=>-.24+(rise+.92)*Math.sqrt(Math.max(0,4*t*(1-t)))
  const steps=Math.ceil(len/.44)
  for(let i=0;i<steps;i++){
    const a=i/steps,b=(i+1)/steps,ta=top(a),tb=top(b),ha=under(a),hb=under(b)
    g.face(stone[i%4],point(a,ta,-1.26),point(a,ta,1.26),point(b,tb,1.26),point(b,tb,-1.26))
    g.face(0xa78e78,point(a,ha,-1.26),point(a,ha,1.26),point(b,hb,1.26),point(b,hb,-1.26))
    for(const s of [-1,1]){
      const w=s*1.26
      g.face(sandstone,point(a,ha,w),point(b,hb,w),point(b,tb,w),point(a,ta,w))
      g.face(stone[(i+1)%4],point(a,ha,w*1.01),point(b,hb,w*1.01),point(b,hb+.33,w*1.01),point(a,ha+.33,w*1.01))
      g.post(point(a,ta+.19,w),point(b,tb+.19,w),.24,stone[i%4])
      g.post(point(a,ta+.41,w),point(b,tb+.41,w),.125,chalk)
    }
    if(Math.min(ha,hb)<2){
      const [u,,v]=point((a+b)/2,0,0)
      bounds?.rectangle(u-(Math.abs(dz)*1.26+.23*Math.abs(dx))/len,v-(Math.abs(dx)*1.26+.23*Math.abs(dz))/len,
        u+(Math.abs(dz)*1.26+.23*Math.abs(dx))/len,v+(Math.abs(dx)*1.26+.23*Math.abs(dz))/len)
    }
  }
  for(const t of [0,1])for(const s of [-1,1])g.box(point(t,1.61,1.22*s),[.56,1.39,.56],sandstone)
}

function harbourBoard(g:Geometry){
  const at=(u:number,y:number,v=0):Point=>[12.66+(v-u)*.707,y,-16.5-(u+v)*.707]
  for(const s of [-1,1])g.post(at(s*2,.24),at(s*2,5.26),.21,walnut)
  for(let j=0;j<4;j++)g.beveledBox(at(0,2.53+j*.7,.14),[5.96,.685,.23],j%2?oak:0x92592f,[0,-.7854,0])
  for(const s of [-1,1])for(const y of [2.54,4.65])g.rock(at(s*2.71,y,.29),[.073,.073,.073],iron)
  for(const [row,word] of ['HOME','HARBOUR'].entries()){
    const height=row ? .72:.85
    for(let i=0;i<word.length;i++){
      const lines=word[i]==='O'?[[.17,0,0,.2,0,.8,.17,1,.53,1,.7,.8,.7,.2,.53,0,.17,0]]:glyphs[word[i]]
      for(const line of lines){
        const p=(k:number)=>at((i-(word.length-1)/2+line[k]-.35)*height,3.78-row*1.15+height*line[k+1],.31)
        for(let k=2;k<line.length;k+=2)g.post(p(k-2),p(k),.055,lime)
      }
    }
  }
}

export function homeMarket(shore:Geometry,bounds?:Boundaries){
  const g=new Geometry()
  const setback=2.1
  promenade(g)
  bounds?.rectangle(-11,5.63+setback,15,13.5+setback)
  bounds?.rectangle(15,6.7+setback,18.1,8.8+setback)
  cottage(g,9.7,9.28,4.6,4.46,3.12,lime,'shed')
  cottage(g,3.06,10,8.31,5.18,6.02,0xfff0da,'bakery')
  cottage(g,-10.41,9.34,4.79,4.66,5.79,0xffdeb2,'fruit',true)
  cottage(g,11.72,14.48,4.86,4.53,4.92,0xf4d7aa,'house',true)
  cottage(g,6.04,15.87,5.93,4.55,5.55,0xf5bf7c,'house')
  cottage(g,-1.67,16.34,7,4.59,7.15,0xf8cb92,'balcony')
  cottage(g,-8.37,15.17,5.74,4.53,5.74,lime,'house')
  cottage(g,-16.26,12.03,5.76,4.74,6.69,0xffe0c1,'balcony',true)
  gateway(g)
  bounds?.rectangle(-13.3,4.02+setback,-10.96,13.5+setback)
  // Round orchard crowns behind the roofline and on the end of the quay.
  for(const [x,z,y] of [[14,16.7,7.4],[9,19,8.6],[2.6,19.7,10],[-6,19.42,9.77],[-12.4,17.6,9.49]]){
    g.post([x,.83,z],[x,y,z],.16,oak)
    for(let i=0;i<4;i++){
      const a=i*2.4,u=x+Math.sin(a)*1.18,v=z+Math.cos(a)*1.16,h=y+(i%3)*.83
      g.post([x,y-2.05,z],[u,h,v],.104,oak)
      g.rock([u,h,v],[1.6,1.75,1.57],[0x599544,0x76ac3c,0x93bc45,0x488d42][i])
    }
  }
  // Lavender and trailing vines in terracotta pots by the arch.
  for(const [x,z] of [[-2.06,9.24],[-2.63,8.9],[-7.48,9.31],[7.41,8.88]]){
    g.post([x,floor,z],[x,floor+.6,z],.27,clay)
    g.post([x,floor+.48,z],[x,floor+.63,z],.34,0xe78a56)
    for(let j=0;j<7;j++){
      const u=x+.24*Math.cos(j*2),v=z+.25*Math.sin(j*2)
      const h=floor+.77+.19*Math.sin(j*5)
      g.rock([u,h,v],[.18,.23,.18],j%2?0x50963a:0x7caa39)
      g.rock([u,h+.18,v],[.091,.12,.091],j%3?0xc585db:lime)
    }
  }
  const market=g.build('Harbour market and vaulted lane',true)
  market.position.z=setback
  for(const x of [9,-5.32]){
    const start=x===9?5.44:6
    const end=5.63+setback
    bounds?.rectangle(x-1.31,start,x+1.31,end)
    for(let i=0;i<7;i++)shore.box([x,.86,start+(end-start)*(i+.5)/7],[2.62,.19,(end-start)/7-.01],i%2?oak:0xb48054)
  }
  bridge(shore,bounds,-11.8,-4.45,-10,-14.36,1.37)
  const span=new Geometry()
  bridge(span,bounds,-9.26,-15.92,9.41,-15.92,2.88)
  harbourBoard(shore)
  for(const side of [-1,1]){
    shore.box([-15+side*.91,1.14,-15],[.15,1.37,.61],oak)
    shore.box([-15+side*.91,1.99,-14.71],[.13,1.03,.13],walnut)
  }
  for(let j=0;j<3;j++){
    shore.box([-15,1.82,-15.2+j*.21],[2.37,.11,.18],oak)
    shore.box([-15,2.04+j*.18,-14.69],[2.39,.155,.11],oak)
  }
  for(const [x,z] of [[-13,-17.7],[-14,-17.5],[10.6,-18.1],[11.6,-18.3]])cargo(shore,x,1.23,z,x===-13||x===11.6)
  return {market,footbridge:span.build('Home channel footbridge',true)}
}

