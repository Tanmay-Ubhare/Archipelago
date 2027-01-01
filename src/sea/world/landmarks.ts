import { courseScale, courseXZ, courseTurn, type RacePoint } from '../racing/raceCourse'
import { racingTrack } from '../racing/racingTrack'
import { Group, Mesh, MeshStandardMaterial } from 'three'
import type { Boundaries } from '../navigation/collisions'
import { Geometry } from '../terrain/geometry'
import { homeMarket } from '../locations/home/homeMarket'
import { mooredVessels } from './mooredVessels'
import { submarineBase } from '../locations/submarineBase'
import { turtleAtoll } from '../locations/turtleAtoll'
import { crystalMine } from '../locations/crystalMine'
import { windmillRidge } from '../locations/windmillRidge'
import { sunkenRuins } from '../locations/sunkenRuins'
import { volcanoOutpost } from '../locations/volcanoOutpost'
import { smugglersCove } from '../locations/smugglersCove'
import { fishingVillage } from '../locations/fishingVillage'
import { addSlurper } from '../locations/slurper'
import { landmarks, slurperVortex } from './geography'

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

export function buildLandmarks(bounds?:Boundaries){
  const proportions:Record<string,[number,number]>={
    falls:[1.12,1.18]
  }
  const coast=new Group()
  const town=new Geometry()
  coast.add(homeMarket(town,bounds))
  mooredVessels(town,bounds)
  coast.add(town.build('Harbour quays and vessels',true))
  const animate:((time:number,heightAt?:(x:number,z:number)=>number,player?:RacePoint)=>void)[]=[]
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
      case 'base': submarineBase(site,g,light,bounds,animate); break
      case 'fire': volcanoOutpost(g,light,site,bounds,animate); break
      case 'atoll': turtleAtoll(site,g,bounds,animate); break
      case 'ruins': sunkenRuins(site,g,bounds,animate); break
      case 'cove': smugglersCove(site,g,bounds,animate); break
      case 'fish': fishingVillage(site,g,bounds,animate); break
      case 'slurper':
        site.rotation.y=Math.PI
        animate.push(addSlurper(site))
        bounds?.circle(slurperVortex.x,slurperVortex.z,.28)
        break
      case 'falls': falls(g,site,animate); block(0,1,10,5); break
      case 'race': {
        const [ox,oz]=courseXZ(0,0)
        site.position.set(ox,0,oz)
        site.rotation.y=courseTurn
        site.scale.set(courseScale,1,courseScale)
        racingTrack(site,g,bounds,animate)
        break
      }
    }
    site.add(g.build(name+' scenery',true,.8,undefined,key==='race'?6:10))
    if(key==='mine'||key==='fire'||key==='base'){
      const glow=light.build(key==='base'?'Dock floodlights':'Mineral glow',false)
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
  return {coast,update(t:number,heightAt?:(x:number,z:number)=>number,player?:RacePoint){
    for(const move of animate)move(t,heightAt,player)
  }}
}
