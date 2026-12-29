import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three'
import { coastalPalette } from './coastalPalette'

type Promontory = {
  x: number; z: number; width: number; depth: number
  turn: number; summits: readonly number[]; layer: 0 | 1 | 2; phase: number
}

// Offset the ridgelines in bearing as well as distance. The northward
// opening stays visible behind the crane and the southern horizon stays open.
const promontories: readonly Promontory[] = [
  { x:-124,z:-237,width:72,depth:33,turn:-.23,summits:[26,43,30,37],layer:0,phase:.5 },
  { x:124,z:-245,width:68,depth:36,turn:.31,summits:[28,48,46,26],layer:0,phase:1.6 },
  { x:-157,z:-292,width:94,depth:44,turn:-.13,summits:[45,53,39,57],layer:1,phase:2 },
  { x:149,z:-309,width:94,depth:46,turn:.18,summits:[48,64,43,49],layer:1,phase:3 },
  { x:22,z:-362,width:63,depth:30,turn:.04,summits:[19,43,29,40],layer:2,phase:4 },
  { x:-211,z:107,width:52,depth:26,turn:.51,summits:[24,30,22,18],layer:1,phase:4.9 },
  { x:202,z:113,width:44,depth:28,turn:-.65,summits:[20,33,21,26],layer:1,phase:5.4 },
  { x:-229,z:155,width:62,depth:25,turn:.54,summits:[34,37,42,21],layer:2,phase:6.1 },
]

function elevation(ridge:Promontory,u:number,v:number) {
  const bend = .18*Math.sin(3.2*u+ridge.phase) + .11*Math.cos(6*u-ridge.phase)
  const edge = Math.max(0,1-u*u-((v-bend)/.79)**2)
  const peaks=ridge.summits.reduce((height,peak,i)=>{
    const crest = (i-1.5)*.43+.073*Math.sin(i+ridge.phase)
    const delta=(u-crest-.23*v)/(.24+i*.024)
    return Math.max(height,peak*Math.exp(-delta*delta*.69))
  },0)
  const cuts=.94+.075*Math.sin(19*u+7*v+ridge.phase)*Math.cos(10*v)
    +.035*Math.sin(37*u-11*v+ridge.phase)
  return peaks*edge**1.17*cuts-1.55
}

export function coastalBackdrop() {
  const positions:number[]=[], colours:number[]=[], indices:number[]=[]
  const mist=new Color(coastalPalette.horizon), base=new Color(), shade=new Color()
  const coloursByDepth=[0x5d898c,0x7099ac,0x90aec1]
  const along=62, across=23
  for (const ridge of promontories) {
    const first=positions.length/3
    const cosine=Math.cos(ridge.turn), sine=Math.sin(ridge.turn)
    base.setHex(coloursByDepth[ridge.layer])
    for(let j=0;j<=across;j++)for(let i=0;i<=along;i++){
      const u=i/along*2-1, v=j/across*2-1
      const height=elevation(ridge,u,v)
      const x=u*ridge.width, z=v*ridge.depth
      positions.push(ridge.x+x*cosine-z*sine,height,ridge.z+x*sine+z*cosine)
      const relief=(height-elevation(ridge,u+.018,v+.036))/3
      const contrast=.19-ridge.layer*.055
      shade.copy(base).multiplyScalar(1+Math.max(-1,Math.min(1,relief))*contrast)
      const air=.20+ridge.layer*.18
      shade.lerp(mist,air+(1-air)*Math.exp(-Math.max(0,height)/7.8))
      colours.push(shade.r,shade.g,shade.b)
      if(i&&j) {
        const d=first+j*(along+1)+i, c=d-1, b=d-along-1, a=b-1
        indices.push(a,c,b,b,c,d)
      }
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colours,3))
  geometry.setIndex(indices)
  // Vertex colors already contain the layer's atmospheric fade. Match the
  // display-linear fog at the base and encode with the renderer like the sky.
  const mesh=new Mesh(geometry,new MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false}))
  mesh.name='Layered coastal mountains'
  return mesh
}
