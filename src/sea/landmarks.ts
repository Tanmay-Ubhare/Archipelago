import { Group, Mesh, MeshStandardMaterial } from 'three'
import type { Boundaries } from './collisions'
import { Geometry, type Point } from './geometry'
import { homeMarket } from './homeMarket'
import { mooredVessels } from './mooredVessels'
import { mangroveSanctuary } from './mangroveSanctuary'
import { turtleAtoll } from './turtleAtoll'
import { crystalMine } from './crystalMine'
import { windmillRidge } from './windmillRidge'
import { sunkenRuins } from './sunkenRuins'
import { volcanoOutpost } from './volcanoOutpost'
import { smugglersCove } from './smugglersCove'
import { fishingVillage } from './fishingVillage'
import { landmarks } from './geography'

const beam=0x76432b, plank=0xc58a4e, ivory=0xffedc3, glass=0x234951, tile=0xca5537
const slate=0x4e626c, stone=0xb5bdb2, brass=0xf8b637, ink=0x202c39
const tau=Math.PI*2

// Local metres, with the positive Z face looking out across the landing.
function taper(g:Geometry,x:number,y:number,z:number,r:number,top:number,h:number,color:number,n=12){
  const p=(i:number,s:number,v:number):Point=>[x+s*Math.cos(i*tau/n),v,z+s*Math.sin(i*tau/n)]
  for(let i=0;i<n;i++){
    g.face(color,p(i,r,y),p(i,top,y+h),p(i+1,top,y+h),p(i+1,r,y))
    if(top)g.face(color,[x,y+h,z],p(i+1,top,y+h),p(i,top,y+h))
  }
}

function submarine(g:Geometry){
  for(const x of [-8,8]){
    for(const side of [-1,1]){
      g.post([x+side*1.52,4,-4],[x+side*.64,14,-4],.17,slate)
      for(let i=0;i<4;i++)g.post([x+side*(1.52-i*.22),4+i*2.5,-4],[x-side*(1.3-i*.22),6.5+i*2.5,-4],.095,stone)
    }
    taper(g,x,13.9,-4,1.2,1.2,.55,slate)
    taper(g,x,14.45,-4,.45,2,1,ivory)
    g.post([x,14.7,-4],[x,16.7,-4],.095,ink)
    g.rock([x,16.7,-4],[.24,.24,.24],tile)
  }
  for(const x of [-5.2,5.2])for(let i=0;i<5;i++){
    const z=7+i*2.27
    g.post([x,.85,z],[x,1.52,z],.22,slate)
    g.post([x,1.36,z],[x,1.54,z],.23,brass)
  }
  for(let i=0;i<12;i++)g.box([-10.3+i*.42,7,5.11],[.07,1.24,.15],slate)
  for(let i=0;i<9;i++)g.box([-3.6+i*.9,6.31,5.52],[.89,.37,.12],i%2?ink:brass)
  for(let i=-3;i<=3;i++)g.rock([i*2.7,5,-2],[4.4,6.5-Math.abs(i),5],i%2?slate:0x68747a)
  g.box([0,3.5,3],[9,7,1],ink)
  for(let i=0;i<3;i++){
    const x=5.6-i*.47
    for(const s of [-1,1])g.beveledBox([x*s,3.7,2+i*1.42],[1.26,7.4,2],i===1?slate:stone)
    g.beveledBox([0,7.48-i*.34,2+i*1.42],[2*x+1.24,1.15,2],i===1?slate:stone)
  }
  for(const s of [-1,1]){
    g.box([s*5.2,.15,10],[2.4,1.8,14],stone)
    for(let i=0;i<7;i++)g.box([s*4.05,1.04,4.5+i*1.86],[.32,.16,1.8],i%2?ink:brass)
  }
  g.post([0,.42,4],[0,.42,16],1.49,ink)
  g.rock([0,.36,16],[1.6,1.48,2.1],ink)
  g.beveledBox([0,2.35,9],[1.43,2.34,3.28],slate)
  g.box([0,3.12,9],[1.47,.42,3.32],glass)
  g.post([0,3,9],[0,4.6,9],.12,ink)
  g.post([0,4.6,9],[0,4.6,9.56],.12,ink)
  g.box([0,.96,13],[5.7,.22,1.13],slate)
  g.box([-8,4,3],[5,8,4],stone)
  g.box([-8,7,3],[5.17,1.03,4.18],glass)
  g.post([-8,8,3],[-8,10,3],.17,slate)
  g.post([-8,10,3],[-8,10.45,3.54],1.68,ivory)
  g.post([-8,10,3],[-8,11.4,4.68],.1,slate)
}

function falls(g:Geometry,group:Group,animate:((t:number)=>void)[]){
  for(let i=0;i<25;i++){
    const a=i*2.4
    const x=Math.cos(a)*(2.85+i%3*.46),z=-.65+Math.sin(a)*3
    if(z>0&&Math.abs(x)<2.4)continue
    g.rock([x,4.65,z],[1.33,1.37+.43*Math.cos(i),1.22],i%2?0x9ca693:0x747f70)
  }
  for(let i=-5;i<=5;i++){
    const x=i*.47,z=1.56+.31*Math.cos(i*3)
    g.box([x,2.72,z],[.55,5.66,.62],i%2?0x8ceeed:0x5cd6df,[-.22,0,0])
    g.box([x,5.43,-1.42],[.54,.18,5.67],0x48cde1)
    g.rock([x,.16,z+.81],[.89,.45,.84],0xd6fffb)
    const streak=new Geometry()
    streak.post([0,0,0],[0,.91,-.21],.079,0xe4fffb)
    const stream=streak.build('Cascade',false)
    group.add(stream)
    animate.push(t=>{
      const v=(t*1.18+i*3.45+20)%1
      stream.position.set(x,4.62-4.4*v,z-.09+.98*v)
    })
  }
  for(const s of [-1,1])for(let i=0;i<5;i++)
    g.rock([s*(3.68+.83*Math.sin(i)),1.44+i*.34,2-i],[1.91,2.72,1.65],i%2?0x8d9281:0x798a83)
}

function grandstand(g:Geometry){
  g.box([-.6,.14,1.6],[7.12,.81,17.63],slate)
  for(let i=-4;i<=4;i++){
    g.box([-.6,.6,1.6-i*1.94],[7.16,.29,1.94],i%2?ivory:tile)
  }
  for(let i=0;i<4;i++)g.box([0,1.53+i*1.48,9.84],[3.54,.27,.15],tile)
  for(const s of [-1,1]){
    g.post([0,8.4,8+s*1.6],[0,11,8+s*1.6],.085,slate)
    g.face(s>0?tile:brass,[0,11,8+s*1.6],[0,9.94,8+s*1.6],[2.25,10.45,8+s*1.6])
  }
  for(let j=0;j<5;j++){
    g.box([-3+j*1.17,.32+j*.48,0],[1.25,2+j*.96,13],stone)
    for(let i=-6;i<=6;i++)g.box([-3+j*1.17,1.45+j*.48,i],[.86,.24,.88],i%3?tile:ivory)
  }
  for(const z of [-6,0,6])g.post([1.64,2,z],[1.64,6.4,z],.16,slate)
  g.box([-.65,6.54,0],[6.95,.28,14],ivory,[0,0,-.13])
  g.box([-4.1,6.94,0],[.18,.48,14],tile)
  g.box([0,3.72,8],[3.4,8.58,3.6],ivory)
  g.box([0,7.64,8],[4.02,1.55,4],glass)
  g.box([0,8.51,8],[4.4,.34,4.35],tile)
}

export function buildLandmarks(bounds?:Boundaries){
  const proportions:Record<string,[number,number]>={
    base:[1.25,1.34],
    falls:[1.12,1.18]
  }
  const coast=new Group()
  const town=new Geometry()
  const {market:quayside,footbridge}=homeMarket(town,bounds)
  coast.add(quayside,footbridge)
  mooredVessels(town,bounds)
  // Covered pit bays on the western straight, facing the timing pontoon.
  for(const z of [-88,-81,-74]){
    town.box([-177,1,z],[5.5,1.12,6.96],slate)
    for(const x of [-179,-175])for(const v of [-3,3]){
      town.post([x,1.5,z+v],[x,4.62,z+v],.16,tile)
      town.post([x,4.62,z+v],[-177,5.45,z+v],.13,slate)
    }
    for(const d of [-1,1])town.box([-177+d*1.31,5,z],[2.93,.23,7],ivory,[0,0,-d*.34])
    town.box([-174.4,4.46,z],[.19,.58,6.96],tile)
    for(let i=0;i<4;i++)town.box([-178+i,1.98,z],[.82,.92,5.9],i%2?tile:ivory)
    bounds?.rectangle(-179.75,z-3.48,-174.25,z+3.48)
  }
  coast.add(town.build('Harbour quays, vessels and pit bays',true))
  const animate:((time:number,heightAt?:(x:number,z:number)=>number)=>void)[]=[]
  for(const [key,{name,anchor}] of Object.entries(landmarks)){
    const site=new Group(), g=new Geometry(), light=new Geometry()
    site.name=name
    const {x,z}=anchor
    site.position.set(x,0,z)
    const [scale,height]=proportions[key]??[1,1]
    site.scale.set(scale,height,scale)
    const block=(u:number,v:number,w:number,d:number)=>
      bounds?.rectangle(x+(u-w/2)*scale,z+(v-d/2)*scale,x+(u+w/2)*scale,z+(v+d/2)*scale)
    switch(key){
      case 'mill': windmillRidge(site,g,bounds,animate); break
      case 'mine': crystalMine(site,g,light,bounds,animate); break
      case 'base': submarine(g); block(0,9,12.8,16); bounds?.circle(x,z+16*scale,1.6*scale); break
      case 'fire': volcanoOutpost(g,light,site,bounds,animate); break
      case 'atoll': turtleAtoll(site,g,bounds,animate); break
      case 'ruins': sunkenRuins(site,g,bounds,animate); break
      case 'cove': smugglersCove(site,g,bounds,animate); break
      case 'fish': fishingVillage(site,g,bounds,animate); break
      case 'falls': falls(g,site,animate); block(0,1,10,5); break
      case 'roots': mangroveSanctuary(site,g,bounds,animate); break
      case 'race':
        // The two legs of the circuit pass on opposite sides of this pontoon.
        site.position.x+=9.5
        site.scale.x=.8
        grandstand(g)
        block(9.02,1.6,5.7,17.63)
        break
    }
    site.add(g.build(name+' scenery',true))
    if(key==='mine'||key==='fire'){
      const glow=light.build('Mineral glow',false)
      glow.traverse(m=>{
        if(m instanceof Mesh && m.material instanceof MeshStandardMaterial){
          m.material.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
              'totalEmissiveRadiance += diffuseColor.rgb * 1.35;')
          }
        }
      })
      site.add(glow)
    }
    coast.add(site)
  }
  return {coast,footbridge,update(t:number,heightAt?:(x:number,z:number)=>number){
    for(const move of animate)move(t,heightAt)
  }}
}
