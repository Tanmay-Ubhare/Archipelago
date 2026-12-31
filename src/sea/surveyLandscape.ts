import { Group, ShapeUtils, Vector2 } from 'three'
import { Geometry, randomSequence, type Point } from './geometry'
import { surveyShore } from './world'
import type { Boundaries } from './collisions'
import type { WindUniform } from './foliage'
import { GroundCoverBuilder } from './groundCover'
import { PalmGrove, palm } from './tropical'

type Ring=readonly (readonly [number,number])[]
const sand=0xf2d196, grass=0x97b34c
const stone=[0x766d65,0x877f72,0x978876,0x6b6763,0xb4a18b]
const clay=[0xa46543,0xbb7950,0xcc9163,0x9e6347,0xcd956d]
const water=[0x4faea9,0x319897,0x69c6bb,0x52b6b4,0x90dbcc]
export const bankY=1.73, summit=8.14

// Triangulate each concave shelf independently. A centre fan would fill the inlet.
function fill(g:Geometry,ring:Ring,y:number,color:number){
  const points=ring.map(([x,z])=>new Vector2(x,z))
  const p=(i:number):Point=>[points[i].x,y,points[i].y]
  for(const [a,b,c] of ShapeUtils.triangulateShape(points,[]))g.face(color,p(a),p(b),p(c))
}

const upland:Ring=[
  [32,-52],[36,-62],[44,-69],[54,-72],[66,-69],[74,-62],[75,-51],[72,-45],
  [72,-40],[69,-36.1],[65,-34.6],[60,-34.5],[56.8,-35.5],[53,-37.9],
  [50.5,-39.38],[46,-39.38],[42,-37.5],[39,-34.6],[34,-33.8],[31,-39.5],
]

function land(g:Geometry){
  const rand=randomSequence(52091)
  const top:Ring=surveyShore.map(([x,z],i)=>{
    // Leave a strip of exposed sand under the stair, with steeper banks upstream.
    if(i===14)return [57.36,-29.55]
    if(i===13)return [60.89,-28.17]
    if(i===12)return [66.1,-28.13]
    const inset=i>=9&&i<12 ? 2.24 : i>=15&&i<=25 ? .47 : 1.38
    const a=surveyShore[(i+surveyShore.length-1)%surveyShore.length],b=surveyShore[(i+1)%surveyShore.length]
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
    return [x-inset*Math.sin(angle),z+inset*Math.cos(angle)]
  })
  const edges=surveyShore.map(([x,z],i)=>{
    const [u,v]=top[i], shallow=i>=9&&i<=14
    const p=(t:number,y:number):Point=>[x+(u-x)*t,y,z+(v-z)*t]
    return [p(-.27,-1.3),p(0,.035),p(.29,.37),p(.76,shallow ? .72 : 1.39+rand()*.18),p(1,bankY)]
  })
  for(let i=0;i<edges.length;i++){
    const a=edges[i],b=edges[(i+1)%edges.length]
    for(let j=0;j<4;j++){
      const tint=j<2||i>=9&&i<=13?sand:j===3?0x9aa349:clay[i%5]
      g.face(tint,a[j],b[j],a[j+1])
      g.face(j===2&&i>14?clay[(i+1)%5]:tint,b[j],b[j+1],a[j+1])
    }
  }
  fill(g,top,bankY,grass)
  g.face(0xe2b97c,[57.01,bankY+.01,-32.22],[58.16,bankY+.01,-32.31],
    [59.42,bankY+.01,-30.17],[57.68,bankY+.01,-29.84])
  // Vary the grass edge above the beach, leaving the turn at the stairs bare.
  for(let j=0;j<9;j++){
    const x=60.5+j*1.07,z=-28.16-.13*Math.max(0,j-5)
    g.face(0xb8bc62,[x-.61,bankY+.012,z-.14],[x+.7,bankY+.012,z-.19],
      [x+rand()*.36,bankY+.012,z-.34-rand()*.69])
  }
  // Irregular triangular buttresses up to the level telescope walk.
  const ledges:Point[][]=[]
  for(let i=0;i<upland.length;i++){
    const [x,z]=upland[i],[u,v]=upland[(i+1)%upland.length]
    const n=Math.ceil(Math.hypot(x-u,z-v)/2.36)
    const a=Math.atan2(v-z,u-x)
    for(let j=0;j<n;j++){
      const t=j/n, dx=x+(u-x)*t,dz=z+(v-z)*t
      const p=(r:number,y:number):Point=>[dx+Math.sin(a)*r,y,dz-Math.cos(a)*r]
      const bevel=dz>-41&&dx>43&&dx<54?.51:1.12
      ledges.push([p(bevel*(.65+rand()*.57),.26),p(bevel*rand(),4.11+rand()*2.26),
        p(.08+rand()*.22,7.43+rand()*.49),p(0,summit)])
    }
  }
  for(let i=0;i<ledges.length;i++){
    const a=ledges[i],b=ledges[(i+1)%ledges.length]
    for(let j=0;j<3;j++){
      g.face(j===2?0x889842:clay[(i+j)%5],a[j],b[j],a[j+1])
      g.face(j===2?grass:clay[(i+3*j+1)%5],b[j],b[j+1],a[j+1])
    }
  }
  fill(g,upland,summit,0x85a041)
  for(const [x,z,h,r] of [[55,-54,8.37,6.11],[50,-54,5.64,5.18],[59,-57,4.58,5.17],[44,-59,3.2,4.6],[67,-61,3.93,5.83]]){
    const offset=rand()*3
    const ring=(i:number,k:number):Point=>{
      const a=i*Math.PI/5+offset+k*.19,d=r*[1,.69,.39,.12][k]*(1+.14*Math.sin(i*13+offset))
      return [x+d*Math.sin(a),summit+h*[0,.43,.84,1][k]-.09+.32*Math.cos(a*3),z+d*Math.cos(a)]
    }
    for(let i=0;i<10;i++){
      for(let j=0;j<3;j++){
        const color=j>0&&h>6?stone:clay
        g.face(color[(i+j)%5],ring(i,j),ring(i+1,j),ring(i,j+1))
        g.face(j===1&&i%4===1?grass:color[(i+j+2)%5],ring(i+1,j),ring(i+1,j+1),ring(i,j+1))
      }
      g.face(h>6?stone[4]:grass,ring(i,3),ring(i+1,3),[x,summit+h+.06,z])
    }
  }
}

function waterfall(g:Geometry){
  const random=randomSequence(931)
  // The winding feeder widens to a projecting lip above the plunge pool.
  const creek=[[45,-59,1.2],[45.9,-54,1.42],[46,-50,1.8],[44.85,-47,1.99],
    [45.5,-44.1,2.22],[47.8,-41.47,2.08],[48.2,-39.28,2.34]]
  for(let i=1;i<creek.length;i++){
    const point=(j:number,k:number):Point=>{
      const [x,z,r]=creek[j]
      return [x+k*r/3,summit+.075+.032*Math.sin(j*5+k),z]
    }
    for(let j=-3;j<3;j++){
      g.face(water[(i+j+5)%5],point(i-1,j),point(i,j),point(i,j+1))
      g.face(water[(i-j+5)%5],point(i-1,j),point(i,j+1),point(i-1,j+1))
    }
    for(const s of [-1,1]){
      const [x,,z]=point(i,3*s)
      g.rock([x,summit+.07,z],[.77,.74+random()*.45,1.28],stone[i%5],[.12,i,.17])
    }
  }
  const gWater=new Group()
  gWater.name='Observatory cascade and foam'
  const motion:((t:number)=>void)[]=[]
  for(let i=0;i<13;i++){
    const x=45.88+i*.36
    const p=(t:number,side:number):Point=>[x+.36*side+.1*Math.sin(t*5+(i+side)*.37),
      summit+.11-8.1*t*t,-39.33+2.31*t+.19*Math.sin((i+side)*2.8)*t]
    for(let j=0;j<7;j++){
      const a=j/7,b=(j+1)/7
      g.face([0x53bfbd,0x8de0d7,0xb7f1ea,0x6cd2cb][(i+j)%4],p(a,0),p(b,0),p(b,1),p(a,1))
    }
    const foam=new Geometry()
    for(let j=0;j<4;j++)foam.rock([random()-.5,random()*.41,random()*1.36],[.66,.54,.85],j%2?0xd9fbef:0xf6fff9)
    const splash=foam.build('Whitewater',false)
    splash.position.set(x,.11,-37.3)
    const crest=new Geometry()
    crest.face(0xeaffff,[-.117,.5,0],[.16,.33,0],[.051,-.5,.14])
    const streak=crest.build('Falling ribbon',false)
    motion.push(t=>{
      const f=(t*1.12+i*.372)%1
      const [u,y,v]=p(f,.38)
      streak.position.set(u,y,v+.09)
      streak.scale.y=.31+f*1.13
      splash.scale.y=1+.29*Math.sin(t*5+i)
    })
    gWater.add(splash,streak)
  }
  for(const [x,y,z,w,h,d] of [[45.15,4,-38.33,1.49,4.86,1.54],[51.1,4.44,-38.96,1.36,4.62,1.58],
    [44.4,1.7,-36.98,1.42,2.81,1.65],[52.51,2.65,-37.59,1.62,3.34,1.61],
    [47.97,4.26,-38.91,.53,4.14,1.04],[53.11,.16,-34.26,1.46,1.48,1.26],
    [44.74,.21,-34.71,1.21,1.05,1.51],[48.33,.1,-34.51,.5,.51,.53],[50.4,.16,-35.8,.62,.57,.66],
    [56.7,.25,-29.64,1.07,1.32,1],[72,.21,-29.42,1.71,1.69,1.23],[62,.41,-28.47,.73,.56,.59],
    [47.69,.21,-23.6,.61,.61,.74],[68.7,.22,-28.44,.69,.61,.53]]){
    g.rock([x,y,z],[w,h,d],stone[Math.floor(random()*5)],[.09,random()*3,.15])
  }
  return {water:gWater,update:(time:number)=>{for(const move of motion)move(time)}}
}

function garden(g:Geometry,wind:WindUniform,low:boolean){
  const random=randomSequence(5381),palms=new PalmGrove(wind),plants=new GroundCoverBuilder(low)
  const trees=new Geometry()
  const grow=(x:number,y:number,z:number,h:number)=>{
    const fork:Point=[x+.11,y+h*.47,z]
    trees.post([x,y-.28,z],fork,.186,0x70422b)
    for(let j=0;j<4;j++){
      const a=j*2.1+x,r=j===0?0:h*.23
      const top:Point=[x+r*Math.sin(a),y+h*(j===0?1:.73+random()*.15),z+r*Math.cos(a)]
      trees.post(fork,top,j===0?.143:.096,0x78432b)
      const w=h*(j===0?.3:.223)
      trees.rock(top,[w,w*1.07,w*.96],[0x93b641,0x7b9f32,0x618733,0x789c3e][j],[.18,a,.3])
    }
    plants.bush([x+.37,y-.11,z-.3],1.21,1,random)
  }
  for(const [x,z,h] of [[34,-37,5.13],[38,-38.5,4.29],[41,-42,4.53],[37,-45,5.53],
    [39,-50,6.21],[43,-53,4.92],[48,-48,3.77],[51.89,-44.16,4.7],[53.77,-46.54,5.14],
    [54,-41.3,4.05],[60,-50,4.96],[64,-51.2,4.72],[69.53,-49.27,5.15],[71,-43.3,4.47],
    [62,-63,5],[47,-64,5.6],[71,-56,5.31],[40.7,-57,5.42],[55,-66,4.62]]){
    grow(x,summit,z,h)
  }
  grow(36,bankY,-29,5.55)
  for(const [x,y,z,h,bend] of [[42.32,summit,-39.91,4.61,.6],[39,bankY,-31.33,5.12,.79],
    [68.8,bankY,-31.25,5.27,-.72],[71.16,bankY,-33.31,6.04,1.7],[65.92,bankY,-29.64,4.46,.2],
    [37.2,summit,-54,5.84,1.4],[73,bankY,-39.4,5.2,.27]])palm(palms,[x,y,z],h,bend,1.03)
  for(const [x,y,z] of [[38,bankY,-25.5],[43,bankY,-24.4],[40,bankY,-32],[45,bankY,-31.75],
    [60,bankY,-32.96],[63,bankY,-32.89],[66,bankY,-30.39],[69,bankY,-32.38],
    [42,summit,-41.45],[48.4,summit,-45.92],[54,summit,-39.58],[56,summit,-36.62],
    [55,summit,-48.42],[68,summit,-45],[39,summit,-38],[65,summit,-51]]){
    for(let i=0;i<6;i++){
      const u=x+(random()-.5)*2.7,v=z+(random()-.5)*1.56
      if(i===0)plants.bush([u,y-.09,v],1.28,2,random)
      else if(i%2)plants.fern([u,y-.05,v],1.27,random)
      else plants.grass.clump([u,y-.02,v],.95,random,2)
    }
  }
  for(const [x,z,n] of [[56.13,-35.83,8],[57.66,-35.21,16],[60.62,-34.46,10],[61.1,-34.41,6]]){
    for(let i=0;i<n;i++){
      const u=x+.19*Math.sin(i*.53),y=summit-.29*i,v=z+.21+i*.034
      g.rock([u,y,v],[.32,.26,.29],i%2?0x728b28:0x63832e)
      g.rock([u-.21,y+.11,v+.12],[.19,.16,.18],i%3?0x94ae3c:0xacc353)
    }
  }
  for(const [x,z,r] of [[37.28,-24.5,.76],[38.36,-24.26,1.12],[39.44,-24.11,.44],
    [42.1,-32.98,1.18],[39.87,-32.36,.63],[58.18,-33.74,1.24],[68.61,-33.67,.78]]){
    g.rock([x,bankY,z],[r,r*.94,r*.8],stone[Math.floor(random()*5)],[.17,x,.35])
  }
  return [palms.build('Survey palms',true),trees.build('Upland groves',true),plants.build('Streamside ferns',wind,true)]
}

export function surveyLandscape(bounds:Pick<Boundaries,'outline'>,wind:WindUniform,low:boolean){
  const g=new Geometry(bounds)
  land(g)
  const falls=waterfall(g)
  const foliage=garden(g,wind,low)
  const terrain=g.build('Observatory headland and stream',true)
  terrain.add(falls.water,...foliage)
  return {terrain,update:falls.update}
}
