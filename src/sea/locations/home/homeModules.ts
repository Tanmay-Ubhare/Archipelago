import { BufferGeometry, Color, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, MeshStandardMaterial,
  Quaternion, Vector3 } from 'three'
import kit from '../../../assets/home/modules.json'
import crafted from '../../../assets/home/waterfront.json'
import { coastalPalette } from '../../rendering/coastalPalette'
import type { Point } from '../../terrain/geometry'

const modules = { ...kit, ...crafted }
const roughness: Record<string, number> = {
  wood: .67, stone: .89, warmStone: .87, stoneDark: .91,
  foliage: .79, plaster: .93, teal: .60, tealShade: .67,
  brass: .44, glazing: .25, clay: .65,
}
type Module = keyof typeof modules
export type Placement = { at: Point; size: Point; yaw?: number; pitch?: number; tint?: number }
const finishes = {
  wall: { wood: 0x805538, stone: 0xf2d6ab },
  pillarWood: { wood: 0x896041, stoneDark: 0xa05e49 },
  planks: { wood: 0xa77b54 },
  hedge: { stone: 0x9a5b45, foliage: 0xc2892b },
  plasterBay: { plaster: 0xf7deb2, stone: 0xd8b490, warmStone: 0xe3c4a0,
    teal: 0x28635d, tealShade: 0x234c47, brass: 0xc39558 },
  shutterBay: { wood: coastalPalette.timber, teal: 0x317f77, tealShade: 0x26625c,
    stone: 0xd8b490, glazing: 0x293f39 },
  barrelTile: { clay: coastalPalette.tile },
} satisfies Record<Module, Record<string, number>>

export function homeModule(name: Module, placements: readonly Placement[]) {
  const group = new Group()
  group.name = 'Home module · ' + name
  if (!placements.length) return group

  const transform = new Matrix4()
  const rotation = new Quaternion()
  const euler = new Euler(0,0,0,'YXZ')
  const offset = new Vector3(), scale = new Vector3()
  const tintColor = new Color()
  const colors: Record<string,number> = finishes[name]
  for (const part of modules[name]) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(part.points,3))
    geometry.setIndex(part.indices)
    geometry.computeVertexNormals()
    const varied = placements.some(p=>p.tint!==undefined)
    const material = new MeshStandardMaterial({
      color:varied?0xffffff:colors[part.material],
      roughness:roughness[part.material], metalness:part.material==='brass'?.25:0,
    })
    const instances = new InstancedMesh(geometry,material,placements.length)
    placements.forEach(({at,size,yaw=0,pitch=0,tint=colors[part.material]},i)=>{
      rotation.setFromEuler(euler.set(pitch,yaw,0))
      transform.compose(offset.set(...at),rotation,scale.set(...size))
      instances.setMatrixAt(i,transform)
      if(varied)instances.setColorAt(i,tintColor.setHex(tint))
    })
    instances.castShadow = instances.receiveShadow = true
    group.add(instances)
  }
  return group
}
