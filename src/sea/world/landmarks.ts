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

export function buildLandmarks(bounds?:Boundaries){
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
