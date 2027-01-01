import { BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import { coastalPalette } from '../../rendering/coastalPalette'
import type { Ground } from './homeVillage'
import { channel } from '../../world/world'
import { harbourPlants } from './homeLife'
import { jettyDeck } from './homeJetty'

// Bake a small local ambient loss on low edges and undersides. The mask
// affects indirect light only, so it never substitutes for a cast shadow.
const bakedMaterials = new WeakSet<MeshStandardMaterial>()
export function shadeHomeDetail(group: Group) {
  group.traverse(object=>{
    if (!(object instanceof InstancedMesh) || !(object.material instanceof MeshStandardMaterial)) return
    const geo=object.geometry
    if (geo.hasAttribute('bakedOcclusion')) return
    geo.computeBoundingBox()
    const {min,max}=geo.boundingBox!
    const size=max.y-min.y
    if (size<.001) return
    const positions=geo.getAttribute('position')
    const normals=geo.getAttribute('normal')
    const colour=new Float32Array(positions.count*3)
    const occlusion=new Float32Array(positions.count)
    for(let i=0;i<positions.count;i++){
      const height=(positions.getY(i)-min.y)/size
      const contact=(1-height)**2
      const underside=Math.max(0,-normals.getY(i))
      const tint=1-.10*contact
      colour.fill(tint,i*3,i*3+3)
      occlusion[i]=1-.19*contact-.09*underside
    }
    geo.setAttribute('color',new Float32BufferAttribute(colour,3))
    geo.setAttribute('bakedOcclusion',new Float32BufferAttribute(occlusion,1))
    const material=object.material
    material.vertexColors=true
    if (bakedMaterials.has(material)) return
    bakedMaterials.add(material)
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float bakedOcclusion;\nvarying float localAmbient;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nlocalAmbient = bakedOcclusion;')
      shader.fragmentShader = 'varying float localAmbient;\n'+shader.fragmentShader
        .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= localAmbient;')
    }
  })
  return group
}

export function homeContactShading(ground: Ground) {
  const position:number[]=[], colour:number[]=[], index:number[]=[]
  const {x,z}=channel.jetty.boathouse
  type Patch = { x:number; z:number; rx:number; rz:number; opacity:number }
  function stamp(patch:Patch, steps:number, surface:Ground, coverage:(x:number,z:number,y:number)=>number) {
    const first=position.length/3
    for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++) {
      const u=i/steps*2-1,v=j/steps*2-1
      const x=patch.x+u*patch.rx,z=patch.z+v*patch.rz
      const y=surface(x,z)
      const fade=Math.max(0,1-u*u-v*v)**1.6
      position.push(x,y+.021,z)
      colour.push(1,1,1,coverage(x,z,y)*fade*patch.opacity)
      if(i&&j){
        const d=first+j*(steps+1)+i,c=d-1,b=d-steps-1,a=b-1
        index.push(a,c,b,b,c,d)
      }
    }
  }
  // Dry terrain only. The same placement data drives the vegetation and its
  // ground contacts, so neither patch can drift onto a new beach or the dock.
  const dry=(_x:number,_z:number,y:number)=>y>1.55?1:0
  for(const patch of [
    {x:x+3.18,z:z+.4,rx:1.52,rz:3.34,opacity:.39},
    {x:x-.96,z:z+3.42,rx:3.25,rz:.72,opacity:.23},
    {x:x-.9,z:z-3.31,rx:3.32,rz:.69,opacity:.20},
    ...harbourPlants.map(([x,z,spread])=>({x,z,rx:spread*.87,rz:spread*.78,opacity:.32})),
  ]) stamp(patch,8,ground,dry)

  const {edge,length,width}=channel.jetty
  const onDeck=(u:number,v:number)=>Math.max(0,Math.min(1,
    (u-(edge-width))/.08,(edge-u)/.08,(length/2-Math.abs(v))/.08))
  for(const u of [edge-width+.204,edge-.181]){
    for(let i=-3;i<=3;i++){
      stamp({x:u,z:i*1.91,rx:.36,rz:.40,opacity:.46},6,()=>jettyDeck-.009,onDeck)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(position,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colour,4))
  geometry.setIndex(index)
  const shadow=new Mesh(geometry,new MeshBasicMaterial({
    color:coastalPalette.contact,toneMapped:false,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  }))
  shadow.name='Home Harbour soft contact shading'
  return shadow
}
