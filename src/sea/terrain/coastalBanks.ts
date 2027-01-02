import { alpineFoothills, alpineHeight, alpineRunoff, alpineTint } from './alpineRange'
import { appendAlpineRange } from './alpineSculpture'
import { terrainSampler } from './terrainSampler'
import { courseXZ } from '../racing/raceCourse'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh, MeshDepthMaterial,
  MeshStandardMaterial, ShapeUtils, Vector2, Vector3 } from 'three'
import { beachClub, dressIsland, palm, PalmGrove } from '../vegetation/tropical'
import { coastalPalette } from '../rendering/coastalPalette'
import { explorationSites, geographyCoasts, landmarks, slurperShoal } from '../world/geography'
import { Geometry, randomSequence, type Point } from './geometry'
import { addRockCluster, coastalRockPalette } from './rockKit'
import type { Boundaries } from '../navigation/collisions'
import { coastWind } from '../vegetation/coastWind'
import { coastalFoliage } from '../vegetation/foliage'
import { TreeGroveBuilder, type TreeType } from '../vegetation/treeKit'
import { GroundCoverBuilder, patchDensity } from '../vegetation/groundCover'
import { oliveGrassPalette } from '../vegetation/grass'
import { bankPlanting, placePlanting, plantCoast, type VegetationPlacement } from '../vegetation/vegetationLayout'

export const shoreSeed = 481307
type Bank = typeof geographyCoasts[number]
type Triangle = readonly [number, number, number]
const canopyTints = [...oliveGrassPalette]
const palmCanopy = [coastalFoliage.jade, coastalFoliage.chartreuse, coastalFoliage.lime, coastalFoliage.fern]
const bark = 0x765038

function distanceToBank(x: number, z: number, outline: Bank['outline']) {
  let best = Infinity
  for (let i=0; i<outline.length; i++) {
    const [ax,az]=outline[i], [bx,bz]=outline[(i+1)%outline.length]
    const dx=bx-ax, dz=bz-az
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)))
    best=Math.min(best,(x-ax-dx*t)**2+(z-az-dz*t)**2)
  }
  return Math.sqrt(best)
}

const atollShore=(name:string)=>name==='Turtle Atoll'||name.startsWith('Atoll ')

function defineBank(bank: Bank, bounds: Boundaries) {
  const ring = bank.outline
  const atoll=atollShore(bank.name)
  const naval=bank.name.startsWith('Naval ')
  const slurper=bank===slurperShoal
  const alpine = bank.name === 'Eastern highlands'
  const maxEdgeSquared=atoll||naval ? .38 : slurper ? 2.25 : 6.25
  // These coordinates are the same coastline used in the chart and water SDF.
  bounds.shore(ring.map(([x,z])=>[x,0,z]))
  const plan=ring.map(([x,z])=>new Vector2(x,z))
  const pending=ShapeUtils.triangulateShape(plan,[]).map(([a,b,c]):Triangle=>[a,b,c])
  let faces: Triangle[]=[]
  const midpoints=new Map<number,number>()
  const edgeKey=(a:number,b:number)=>Math.min(a,b)*65536+Math.max(a,b)
  while(pending.length){
    let [a,b,c]=pending.pop()!
    const refinesStream = alpine && Math.max(plan[a].x, plan[b].x, plan[c].x) > 91 &&
      Math.min(plan[a].x, plan[b].x, plan[c].x) < 105 &&
      Math.max(plan[a].y, plan[b].y, plan[c].y) > -120 &&
      Math.min(plan[a].y, plan[b].y, plan[c].y) < -108
    const edgeLimit = alpine ? (refinesStream ? 1.1 : 5.76) : maxEdgeSquared
    const ab=plan[a].distanceToSquared(plan[b])
    const bc=plan[b].distanceToSquared(plan[c])
    const ca=plan[c].distanceToSquared(plan[a])
    if(Math.max(ab,bc,ca)<=edgeLimit){
      faces.push([a,c,b])
      continue
    }
    if(bc>ab&&bc>=ca) [a,b,c]=[b,c,a]
    else if(ca>ab) [a,b,c]=[c,a,b]
    const key=edgeKey(a,b)
    let m=midpoints.get(key)
    if(m===undefined){
      m=plan.length
      midpoints.set(key,m)
      plan.push(plan[a].clone().lerp(plan[b],.5))
    }
    pending.push([a,m,c],[m,b,c])
  }
  if(alpine){
    // The finer stream triangles can share an edge with a larger rock facet.
    // Split that facet at the existing edge vertex so the heights meet exactly.
    const stitched:Triangle[]=[]
    while(faces.length){
      let [a,b,c]=faces.pop()!
      let m=midpoints.get(edgeKey(a,b))
      if(m===undefined){ [a,b,c]=[b,c,a]; m=midpoints.get(edgeKey(a,b)) }
      if(m===undefined){ [a,b,c]=[b,c,a]; m=midpoints.get(edgeKey(a,b)) }
      if(m===undefined)stitched.push([a,b,c])
      else faces.push([a,m,c],[m,b,c])
    }
    faces=stitched
  }
  const positions:number[]=[], colors:number[]=[]
  const drySand=new Color(0xfff4bd), wetSand=new Color(0xf5d5a9)
  const raised=new Color(0x429b58), cliff=new Color(coastalPalette.laterite), tint=new Color()
  const trail=new Color(0xffc87b)
  const highland=bank.name==='Western highlands'||bank.name==='Clocktower ridge'
  const narrow=Math.min(bank.rx,bank.rz)
  for(const {x,y:z} of plan){
    const d=distanceToBank(x,z,ring)
    const relief=.5+.5*Math.sin(.23*(x-bank.dx)+Math.cos((z-bank.dz)*.33)*.8)
    const stepWidth=Math.min(narrow*.37,2.95)*(.73+.49*relief)
    const beach=Math.min(d/Math.max(.65,stepWidth*.47),1)
    const ledge=Math.min(Math.max(0,d/Math.max(1,stepWidth)-.43),.65)/.65
    const inland=Math.min(Math.max(0,d/Math.max(1.65,stepWidth)-1),1)
    let height=-.075+.34*beach+bank.height*(.62*ledge+.22*inland)
      +inland*relief*bank.height*.16
    const cove=bank.name==='Shipwreck headland'||bank.name.startsWith('Cove ')
    if(bank.name==='Orchard saddle')height=.47*Math.min(1,d/1.1)-.08
    if(bank.name==='Volcano island')height=Math.min(1,d/1.3)*.52-.08
    if(bank.name==='Outpost sign beach')height=1.14*Math.min(1,d/1.52)-.06
    const ruins=bank.name==='Temple beach'||bank.name==='Ruins sign beach'
    if(ruins)height=(bank.height+.05)*Math.min(1,d/1.62)-.05
    if(cove)height=.79*Math.min(1,d/1.72)-.06
    if(highland){
      const ridge=Math.sin(x*.14+Math.sin(z*.16))*.5+.5
      height+=inland*Math.min(1,Math.max(0,(-z-123)/12))*ridge*ridge*3.8
    }
    if(alpine)height=alpineHeight(x,z,d,relief)
    if(bank.name==='Western highlands'){
      // Cut into the actual plateau so the mine floor and haul roads stay exposed.
      const mine=landmarks.mine.anchor
      const shoulder=Math.max(0,Math.abs(x-mine.x)-12.5,mine.z-9-z)
      height=Math.min(height,1.04*Math.min(1,d/1.69)-.06+shoulder*.91)
    }
    if(bank.name===explorationSites.fishing.name){
      // Sand under the pilings, a raised orchard behind the left-hand shop.
      const ridge=Math.max(0,Math.min(1,Math.min(x-119.52,-z-51.06,d-1.15)/2.83))
      height=-.04+1.08*Math.min(1,d/2)+ridge*(3.12+.45*relief)
    }
    if(bank.name==='Fish market sandbar')height=.93*Math.min(1,d/1.78)-.04
    if(bank.name==='Slipway headland' && x<-49)height=Math.min(height,1.11)
    if(bank.name==='Project headland'){
      // Cut a steep laterite face behind the shed and a low sandy tongue to the west.
      const shelf=Math.min(1,Math.max(0,(x+21)/10))
      height*=.09+.91*shelf
      if(z>-102&&x<13)height=Math.min(height,1.45+Math.max(0,x-11.9)*2)
    }
    if(bank.name==='Freight beach'||bank.name==='Crane point'){
      const beach=bank.name==='Freight beach'&&z>-76
      // Keep the apron level under pallets and crane rails. Raise the planted outer edges.
      const lip=bank.name==='Freight beach'?x-15.8:-x-17.75
      const rim=Math.min(1,Math.max(0,lip))
      height=(beach?1.77:1.51+.79*rim)*Math.min(1,d/1.51)-.04
    }
    if(bank.name==='Lighthouse sign rock')height=1.68*Math.min(1,d/1.35)-.08
    if(bank.name==='Authority sign beach')height=1.3*Math.min(1,d/2)-.04
    if(bank.name==='Shipyard slipway')height=1.38*Math.min(1,d/1.1)-.03
    if(bank.name.startsWith('Race '))height=(bank.height+.04)*Math.min(1,d/1.68)-.04
    if(naval)height=.78*Math.min(1,d/.93)-.04
    if(atoll)height=.8*Math.min(1,d/1.25)-.04
    if(slurper)height=bank.height*Math.min(1,d/1.65)-.057
    positions.push(x,height,z)
    const exposed=Math.min(1,Math.max(0,(height-.39)/.89))
    tint.copy(wetSand).lerp(drySand,beach)
    if(bank.name==='Shipyard slipway')tint.setHex(0xe3bc88).lerp(drySand,1-inland)
    else if(!slurper && bank.name!=='Shipyard sand spit' && bank.name !== 'Southwest sandbar') tint.lerp(cliff,exposed*.95).lerp(raised,Math.min(1, inland*1.9))
    if(bank.name.startsWith('Race '))tint.copy(wetSand).lerp(drySand,beach).lerp(raised,bank.name==='Race sign island'?0:.85*inland)
    if(naval)tint.setHex(0x746e67).lerp(drySand,Math.min(.69,d*.65))
    if(atoll)tint.copy(wetSand).lerp(drySand,Math.min(1,d/1.3))
    if(alpine)alpineTint(tint,x,height,z,d)
    if(highland){
      const path=x<0?-82+6*Math.sin(z*.21)+.36*(z+130):76+6*Math.cos(z*.24)-.42*(z+125)
      const fork=x<0?-141+5*Math.sin(x*.22):-140+6*Math.cos(x*.2)
      const distance=Math.min(Math.abs(x-path),Math.abs(z-fork))
      tint.lerp(trail,Math.min(1,Math.max(0,2.4-distance))*inland)
    }
    if(bank.name==='Project headland'){
      if(x<-17)tint.lerp(drySand,.86)
      else if(height>.4)tint.setHex(0xc67d52).lerp(raised,Math.max(0,Math.min(1,(height-5.7)/1.5)))
    }
    if(bank.name===explorationSites.fishing.name){
      tint.copy(wetSand).lerp(drySand,beach)
      if(height>1.1)tint.setHex(0xba855d).lerp(raised,Math.min(1,Math.max(0,height-3)))
    }
    if(bank.name==='Western highlands' && Math.abs(x+48)<14 && z>-129){
      tint.copy(wetSand).lerp(drySand,beach)
      if(height>.85)tint.lerp(raised,Math.min(.83,Math.max(0,d-2.15)*.39))
    }
    if(bank.name==='Orchard saddle')tint.copy(drySand)
    if(bank.name==='Volcano island')tint.setHex(0x49403d)
    if(bank.name==='Outpost sign beach')tint.setHex(0xb19876).lerp(cliff,.37+.28*Math.sin(x*1.54))
    if(ruins)tint.copy(wetSand).lerp(drySand,beach)
    if(cove)tint.copy(wetSand).lerp(drySand,beach)
    if(bank.name==='Fish market sandbar')tint.copy(wetSand).lerp(drySand,beach)
    if(bank.name==='Lighthouse sign rock')tint.setHex(height<1.43?0x71675b:0xd2a062)
    if(bank.name==='Authority sign beach')tint.copy(drySand).lerp(raised,Math.min(.88,Math.max(0,d-1.65)))
    if(bank.name==='Freight beach')tint.lerp(drySand,z>-77 ? .95:.42)
    const bedding=.040*Math.cos(height*4.6+x*.076+z*.066)*exposed*(1-inland)
    tint.multiplyScalar(.94+.11*relief+bedding)
    colors.push(tint.r,tint.g,tint.b)
  }
  // Collect subdivided boundary ring in order and extrude an underwater sand skirt (-0.88 m)
  // so coastal banks never show a hard seam in wave troughs.
  const boundaryIndices: number[] = []
  const collectEdge = (a: number, b: number) => {
    const m = midpoints.get(Math.min(a, b) * 65536 + Math.max(a, b))
    if (m === undefined) { boundaryIndices.push(a); return }
    collectEdge(a, m)
    collectEdge(m, b)
  }
  for (let i = 0; i < ring.length; i++) collectEdge(i, (i + 1) % ring.length)
  const skirtStart = positions.length / 3
  for (let i = 0; i < boundaryIndices.length; i++) {
    const idx = boundaryIndices[i]
    const bx = positions[idx * 3], bz = positions[idx * 3 + 2]
    const prev = boundaryIndices[(i - 1 + boundaryIndices.length) % boundaryIndices.length]
    const next = boundaryIndices[(i + 1) % boundaryIndices.length]
    const tx = positions[next * 3] - positions[prev * 3]
    const tz = positions[next * 3 + 2] - positions[prev * 3 + 2]
    let nx = -tz, nz = tx
    const nLen = Math.hypot(nx, nz) || 1
    nx /= nLen; nz /= nLen
    if (nx * (bx - bank.x) + nz * (bz - bank.z) < 0) { nx = -nx; nz = -nz }
    positions.push(bx + nx * 1.85, -.88, bz + nz * 1.85)
    colors.push(wetSand.r * .9, wetSand.g * .9, wetSand.b * .9)
  }
  for (let i = 0; i < boundaryIndices.length; i++) {
    const j = (i + 1) % boundaryIndices.length
    const a = boundaryIndices[i], b = boundaryIndices[j]
    const sa = skirtStart + i, sb = skirtStart + j
    if(slurper)faces.push([a, sb, sa], [a, b, sb])
    else faces.push([a, sa, sb], [a, sb, b])
  }
  if (alpine) appendAlpineRange(positions, colors, faces)
  const mesh=new Mesh(new BufferGeometry(), new MeshStandardMaterial({
    vertexColors:true, flatShading:false, roughness:.92, side:DoubleSide,
  }))
  mesh.geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  mesh.geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  mesh.geometry.setIndex(faces.flat())
  mesh.geometry.computeVertexNormals()
  mesh.name=bank.name+' shoreline'
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

type Fronds = { position:number[]; color:number[]; flex:number[]; phase:number[] }
function fan(fronds: Fronds, root: Point, size: number, phase: number, palm: boolean){
  const tint=new Color()
  for(let i=0;i<(palm?10:5);i++){
    const angle=phase+i*2.399, dx=Math.cos(angle), dz=Math.sin(angle)
    const span=size*(.77+.21*Math.sin(angle*2))
    const blade=(t:number,w:number):Point=>[
      root[0]+span*(dx*t-dz*w),
      root[1]+span*(.71*Math.sin(t*2.1)-.81*t*t-.35*Math.abs(w)),
      root[2]+span*(dz*t+dx*w),
    ]
    const tip=blade(1,0), spine=blade(.48,0)
    for(const side of [-1,1]){
      const edge=blade(.50,side*(palm?.14:.25))
      tint.setHex(canopyTints[(i+Number(side>0))%canopyTints.length])
      for(const [p,w] of [[root,0],[edge,.37],[spine,.38],[spine,.38],[edge,.37],[tip,1]] as const){
        fronds.position.push(...p)
        fronds.color.push(tint.r,tint.g,tint.b)
        fronds.flex.push(w*Math.min(1,size))
        fronds.phase.push(phase)
      }
    }
  }
}

function bentPalm(wood: Geometry, fronds: Fronds, root:Point, h:number, phase:number){
  const bendX=Math.cos(phase)*h*.25, bendZ=Math.sin(phase)*h*.25
  const joint=(t:number):Point=>[root[0]+bendX*t*t,root[1]-.27+h*t,root[2]+bendZ*t*t]
  for(let i=0;i<9;i++){
    const t=i/9
    wood.post(joint(t),joint((i+1)/9),h*(.044-.025*t),i%3===0?0xa47a51:bark)
  }
  fan(fronds,joint(1),h*.53,phase,true)
}

function broadCrown(wood:Geometry, foliage:Geometry, root:Point, size:number, phase:number, mangrove:boolean,
    soil:(x:number,z:number)=>{y:number}|undefined) {
  const [x,y,z]=root
  const trunk:Point=[x+Math.cos(phase)*size*.15,y+size*.87,z+Math.sin(phase)*size*.15]
  wood.post([x,y-.27,z],trunk,size*.12,bark)
  for(let i=0;i<(mangrove?6:3);i++){
    const a=phase+i*2.399
    const px=x+Math.cos(a)*size*.58, pz=z+Math.sin(a)*size*.58
    const ground=soil(px,pz)
    if(ground)wood.post([px,ground.y-.13,pz],[x,y+size*.35,z],size*.046,bark)
  }
  for(let i=0;i<5;i++){
    const a=phase+i*2.399, r=i===0?0:size*(.4+(i%2)*.12)
    const branch:Point=[x+Math.cos(a)*r,y+size*(1.02+Math.cos(a)*.16),z+Math.sin(a)*r]
    wood.post(trunk,branch,size*.052,bark)
    foliage.rock(branch,[size*.56,size*.44,size*.55],canopyTints[i], [.15,a,.22])
  }
}

function makeFronds(fronds:Fronds,time:{value:number}){
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(fronds.position,3))
  geometry.setAttribute('color',new Float32BufferAttribute(fronds.color,3))
  geometry.setAttribute('flex',new Float32BufferAttribute(fronds.flex,1))
  geometry.setAttribute('phase',new Float32BufferAttribute(fronds.phase,1))
  geometry.computeVertexNormals()
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.76})
  const depth=new MeshDepthMaterial({side:DoubleSide})
  const wind: MeshStandardMaterial['onBeforeCompile'] = shader=>{
    shader.uniforms.coastSeconds=time
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float flex; attribute float phase; uniform float coastSeconds;')
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float gust = flex * flex * sin(coastSeconds * 1.45 + phase);
        transformed.xz += gust * vec2(${coastWind.x},${coastWind.z}) * .105;
        transformed.y += .043 * gust;
      `)
  }
  material.onBeforeCompile=depth.onBeforeCompile=wind
  const mesh=new Mesh(geometry,material)
  mesh.customDepthMaterial=depth
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

type Sector = { x:number; z:number; silhouette:Group; trees:Group; detail:Group }
export function shapeCoastalBanks(bounds:Boundaries, low = false) {
  const terrain=new Group(), planting=new Group()
  terrain.name='Shaped archipelago shores'
  planting.name='Seeded coastal plants'
  const time={value:0}
  const sectors:Sector[]=[]
  const vegetation: VegetationPlacement[][] = []
  const testPoint=new Vector3()
  for(const [index,bank] of geographyCoasts.entries()){
    const {dx,dz}=bank
    const mesh=defineBank(bank,bounds)
    terrain.add(mesh)
    mesh.updateMatrixWorld()
    if(bank===slurperShoal)continue
    if(bank.name==='Eastern highlands'){
      terrain.add(alpineFoothills(mesh))
      planting.add(alpineRunoff(time))
      continue
    }
    if(bank.name.startsWith('Race ')){
      const groves:Record<string,number[][]>={
        'Race north point':[[-160,-106,5,2,.9],[-154,-108,5.7,1,.75],[-147,-107,4.4,2,.6]],
        'Race grandstand':[[-174,-91,5.7,.49,1.2],[-172,-54,5.04,2,.84],[-167,-50,4.3,.25,.91]],
        'Race beach':[[-148,-34,5.1,2,.76],[-143,-30,4.9,.73,.92],[-139,-33,4.31,-.45,.71]],
        'Race bridge island':[[-115,-50,3.9,1.48,1],[-115,-38,4.72,3,.87]],
        'Race sign island':[[-131,-16,3.96,2,.54],[-123,-16,3.59,.23,.93]],
      }
      const palms=groves[bank.name]?.map(([x,z,...rest])=>[...courseXZ(x,z),...rest])
      if(palms)terrain.add(dressIsland(mesh,time,palms,palms.map(([x,z])=>[x+.45,z+.31,1.14])))
      continue
    }
    if(bank.name.startsWith('Naval '))continue
    if(atollShore(bank.name)){
      const trees=bank.name==='Turtle Atoll'?[
        [-3.4,-12.3,2.58,.38],[-1.94,-14,2.94,3.6],[-1.3,-13,1.59,2.5],
        [1.82,-14.7,2.91,.28],[3,-14.4,2.11,3.42],[5.38,-13,2.87,.87],
        [6.22,-12.5,1.94,2.83],[10.21,-7,2.21,.62],[11.25,-6.1,1.89,.45],
        [11.69,-6.29,3.34,4.45],[13.12,-4.8,2.53,3.54],[13.65,-2.09,2.22,1.47],
        [12.84,2.44,2.71,3.04],[11.61,3.65,2.21,.12],
      ]:bank.name==='Atoll west arm'?[
        [-13.02,-2.54,2.21,.53],[-12.04,-3.23,3.42,1.2],[-11.51,-.68,2.43,3.4],[-13.81,-1.36,1.28,.17],
      ]:[[-2.16,12.18,1.62,.42],[-1.21,11.54,2.66,1.6],[0,11.46,1.74,3.51]]
      const palms=trees.map(([x,z,h,a])=>[dx-x,dz-z,h,a,h*.16])
      terrain.add(dressIsland(mesh,time,palms,palms.flatMap(([x,z])=>
        [[x+.31,z+.27,.69],[x-.32,z,.56],[x,z-.45,.51]])))
      continue
    }
    if(bank.name==='Orchard saddle'||bank.name==='Shipwreck headland'||bank.name.startsWith('Cove '))continue
    if(bank.name==='Volcano island'){
      // The trees sit on the rock shelf above the submerged shoreline mesh.
      const shelf:VegetationPlacement[]=[]
      const tree=(id:VegetationPlacement['id'],u:number,v:number,size:number,yaw:number)=>{
        const x=u+dx,z=v+dz
        const matrix=new Matrix4().makeRotationY(yaw).scale(new Vector3(size,size,size))
        matrix.setPosition(x,bank.height-.065,z)
        shelf.push({id,x,z,matrix})
      }
      tree('twin-palms',-13.25,-4.56,.42,1.7)
      tree('triple-palms',18.44,-2.23,.44,.45)
      tree('screw-pine-b',-11.65,-2.64,.27,1.33)
      tree('sea-almond-b',17.24,2.98,.22,.68)
      vegetation.push(shelf)
      continue
    }
    if(bank.name==='Outpost sign beach'||bank.name==='Temple beach'||bank.name==='Ruins sign beach')continue
    // Frame the built terraces and the open side of the lagoon with palms.
    const groves:Partial<Record<Bank['name'],number[][]>>={
      'Project headland':[[-20,-105,5.84,.8,1.24],[-16,-106,6.38,1,1.13],[-13,-108,5.77,-1,1.5],
        [1,-109,5.92,2,1.22],[14,-104,6.05,-1.41,1.36],[17.7,-96,5.31,1,1.22]],
      'Freight beach':[[19,-88.5,6.1,.83,1.19],[17.8,-80,5.93,1.4,1.27],[17,-75,5.43,-.6,1.25]],
      'Crane point':[[-18.2,-86,5.07,2,1.6],[-19,-77.6,4.53,-1,1.2]],
      'Shipyard sand spit':[[-81.1,.54,5.2,.91,1.4],[-79.55,-.64,3.68,2.44,1.3]],
      'Shipyard slipway':[[-84.34,-30,6.35,1.5,1.21],[-54.58,-24,6.14,-.56,1.4],[-52.42,-15,4.38,.74,1.18]],
      'Home sign beach':[[14.9,-14.63,4.86,1.22,1.5]],
      'Home bridge garden':[[-12,-15.56,4.8,1.2,1.6],[-8.77,-18,4,2,1]],
      'Home harbour wall':[[15.75,14,6.92,.91,1.1],[4,21,6.9,1.8,1.4],[-13,18.7,6.5,.75,1.23]],
      'Fishing Village':[[112.88,-58.54,5.02,2.7,1.21],[123.52,-51.38,5.14,1.1,1.04],
        [124.68,-47.86,4.89,.67,1.33],[114.86,-34.39,5.27,.75,1.41],[116.83,-32.03,4.48,2.27,1.18]],
      'Lower harbour cape':[[-10,32,4.26,.82,1.2],[-6,27,4.6,1.4,1.1]],
      'Western highlands':[[-31,-129,5,.7,2],[-70,-121,5,2,2]],
    }
    const palms=groves[bank.name]?.map(([x,z,...rest])=>[x+dx,z+dz,...rest])
    if(palms)terrain.add(dressIsland(mesh,time,palms,palms.flatMap(([x,z])=>
      [[x+.7,z+.55,1.2],[x-.65,z+.24,.88],[x+.15,z-.92,1.07]])))
    if (bank.name === 'Palm headland') {
      terrain.add(dressIsland(mesh, time, [[32,10,5.4,2,2],[34,6,4.7,4,1.3],[37,5,6,3.7,2.2],
        [40,8,4,3.1,1.2],[56,9,6.1,.1,1.7],[59,12,4.6,.3,2]].map(([x,z,...rest])=>[x+dx,z+dz,...rest]),
        [[32,9,1.4],[33,10,1],[34,5,1.2],[36,4,1.3],[38,5,1.1],[39,6,1.3],[33,6,1.25]].map(([x,z,r])=>[x+dx,z+dz,r])))
    }
    if(bank.name==='Fish market sandbar'||bank.name==='Lighthouse sign rock'||bank.name==='Authority sign beach'||bank.name==='Shipyard slipway'||bank.name==='Shipyard sand spit')continue
    const composition = bankPlanting[bank.name]
    if (composition) vegetation.push(plantCoast(mesh, bank, placePlanting(composition,dx,dz), bounds))
    const random=randomSequence(shoreSeed+index*1973)
    const mangrove=/mangrove/i.test(bank.name)
    const sandbar=/sandbar/i.test(bank.name)
    const cell=mangrove?2.85:3.6, sectorSize=64
    const groundAt=terrainSampler(mesh,16)
    const sample=(x:number,z:number)=>{
      const hit=groundAt(x,z)
      if(!hit || !hit.face) return
      testPoint.copy(hit.face.normal)
      return { y:hit.point.y, slope:Math.abs(testPoint.y) }
    }
    if(bank.name==='Freight beach'||bank.name==='Crane point'||bank.name==='Project headland'){
      const trees=new Geometry(), beds=new GroundCoverBuilder(low)
      const ridge=bank.name==='Project headland'
      const east=bank.name==='Freight beach'
      const grove=ridge?[[-14,-105,4],[-9,-106,5],[-5,-108,6.4],[-1,-107,4.6],[4,-108,6],
        [8,-106,5.4],[12,-104,4.2],[15,-101,5.7],[17,-97,5],[17.6,-92,4]]:
        east?[[18,-90,5.3],[18.9,-85,4.5],[17.12,-82,3.3]]:[[-17.6,-91,3.9]]
      for(const [x,z,h] of grove){
        const hit=sample(x,z)
        if(!hit)continue
        const y=hit.y-.23
        trees.post([x,y,z],[x+.17,y+h*.83,z],.205,0x754630)
        for(const side of [-1,1]){
          trees.post([x,y+h*.41,z],[x+side*h*.23,y+h*.8,z+.31],.121,0x805139)
          trees.rock([x+side*h*.207,y+h*.81,z+.34],[h*.256,h*.271,h*.24],
            side<0?0x699237:0x7fa342,[.21,random()*5,.13])
        }
        trees.rock([x+.1,y+h,z],[h*.32,h*.31,h*.322],random()>.5?0x99b644:0x85a83d,[.15,x,.2])
        beds.bush([x,y+.12,z],1.25,2,random)
      }
      for(let i=0;i<32;i++){
        const x=ridge?-14+i*.99:east?16.65+random()*1.27:-18.9-random()
        const z=ridge?-105.5+random()*1.7:east?-92+i*.51:-91+i*.65
        const hit=sample(x,z)
        if(!hit||hit.y<.48||hit.slope<.57)continue
        beds.bush([x,hit.y-.1,z],1.16,i%4,random)
        if(i%9<6)beds.flower([x+.21,hit.y+.23,z+.16],1.16,random)
      }
      terrain.add(trees.build(bank.name+' grove',true))
      planting.add(beds.build(bank.name+' understory',time,true))
      continue
    }
    if(bank.name==='Home sign beach'||bank.name==='Home bridge garden'){
      // Follow the actual bank mesh along the two garden paths.
      const garden=bank.name==='Home bridge garden'
      const path=new Geometry(), plants=new GroundCoverBuilder(low)
      const count=garden?14:10
      for(let i=0;i<count;i++){
        const t=i/(count-1)
        const x=garden?-9.35-t*4.5:9.42+t*3.34
        const z=-15.92+(garden ? .64 : -.45)*Math.sin(t*Math.PI)
        for(const side of [-1,1]){
          const v=z+side*.29,hit=sample(x,v)
          if(!hit||hit.y<.35)continue
          path.beveledBox([x,hit.y-.034,v],[.35,.17,.56],i%3?0xe1c398:0xd3b68f)
        }
      }
      const beds=garden?[[-13,-14.1],[-11.7,-17.4],[-15.8,-16.7]]:[[10.6,-14.6],[13.6,-18.2],[15.5,-16.9]]
      for(const [i,[x,z]] of beds.entries()){
        const hit=sample(x,z)
        if(!hit||hit.y<.4)continue
        plants.bush([x,hit.y-.1,z],1.1,i,random)
        plants.flower([x+.15,hit.y+.17,z-.23],.79,random)
      }
      terrain.add(path.build('Home footpath',true))
      planting.add(plants.build('Harbour garden beds',time,true))
    }
    if(bank.name==='Southwest sandbar'){
      const club=beachClub((x,z)=>sample(x+dx,z+dz))
      club.position.set(dx,0,dz)
      terrain.add(club)
    }
    if(bank.name===explorationSites.fishing.name){
      const grove=new Geometry(),beds=new GroundCoverBuilder(low)
      for(const [x,z,h] of [[116.25,-59.19,4.22],[119.78,-59.73,4.76],[120.44,-55.61,4.91],
        [122.6,-54.29,5.94],[122,-57.63,5.46],[124.6,-60.31,5.32],[126.37,-55.39,5.74],
        [126.74,-50.81,5.45],[129.2,-52.7,4.67],[124.47,-47.51,4.99],[128,-44,4.3],
        [126.15,-40.37,4.61],[130,-46.16,5.1]]){
        const hit=sample(x,z)
        if(!hit)continue
        const y=hit.y-.14
        grove.post([x,y,z],[x+.17,y+h*.85,z],.169,0x724227)
        for(let j=0;j<4;j++){
          const a=x+j*2.1,r=j?h*.239:0
          const crown:Point=[x+r*Math.cos(a),y+h*(j?.75+random()*.12:1),z+r*Math.sin(a)]
          grove.post([x+.11,y+h*.42,z],crown,.098,0x78462c)
          const size=h*(j?.237:.307)
          grove.rock(crown,[size,size*1.06,size],[0x9fbc48,0x739335,0x608432,0x86a23b][j],[.17,a,.27])
        }
        beds.bush([x-.46,y,z+.13],1.2,2,random)
        beds.fern([x+.36,y+.04,z-.45],1.17,random)
      }
      const beachRocks=new Geometry(bounds)
      for(const [x,z,r] of [[109.66,-56.62,1.13],[108.53,-57.71,.59],[111.18,-57.85,.48],
        [111.94,-58.29,.32],[113.16,-31.81,.96],[115.68,-30.83,.56],[114.72,-31.24,.31]]){
        const y=sample(x,z)?.y??.07
        beachRocks.rock([x,y,z],[r,r*1.14,r*.88],r>.91?0x918473:0xa59888,[.12,z,.23])
      }
      terrain.add(beachRocks.build('Fishing cove beach rocks',true))
      terrain.add(grove.build('Fishing village orchard',true))
      planting.add(beds.build('Orchard ferns',time,true))
      continue
    }
    for(let x0=Math.floor(bank.x-bank.rx);x0<bank.x+bank.rx;x0+=sectorSize){
      for(let z0=Math.floor(bank.z-bank.rz);z0<bank.z+bank.rz;z0+=sectorSize){
        const rocks=new PalmGrove(time)
        const silhouette=new Geometry()
        const grove=new TreeGroveBuilder(true)
        const edgeCover=new GroundCoverBuilder(true)
        const detailCover=new GroundCoverBuilder(true)
        const fronds:Fronds={position:[],color:[],flex:[],phase:[]}
        const treeTypes: readonly TreeType[]=['tall','wide','young']
        let paletteCounter=0
        for(let u=0;u<sectorSize;u+=cell) for(let v=0;v<sectorSize;v+=cell){
          const x=x0+u+random()*cell*.95, z=z0+v+random()*cell*.95
          const hit=sample(x,z)
          if(!hit)continue
          const d=distanceToBank(x,z,bank.outline), seed=random()
          const localX=x-dx,localZ=z-dz
          if(bank.name==='Slipway headland'&&x<-49)continue
          if(bank.name==='Clocktower ridge'&&
            x>44&&x<67&&z>-131&&z<-101)continue
          if (bank.name==='Home sign beach'||bank.name==='Home bridge garden' ||
              (bank.name==='Home harbour wall' && x<27) ||
              (bank.name==='Western highlands' && (Math.abs(x-landmarks.base.anchor.x)<16 && Math.abs(z-landmarks.base.anchor.z)<13 || Math.abs(x+48)<15 && z>-133)) ||
              (bank.name==='Lower harbour cape' && localX<-12))continue
          if(!sandbar&&d>1.25&&seed<.20&&hit.y>.08){
            const r=Math.min(d*.45,.55+random()*.85)
            addRockCluster(rocks,x,hit.y-.10,z,r,random,hit.y<.28?[0x81afbd,0x91bbc1,0xb2d6d7]:coastalRockPalette,low)
          }
          if (composition) continue
          const phase=random()*Math.PI*2
          if(d>1.3&&d<3.5&&hit.y>.48&&hit.slope>.70){
            edgeCover.grass.clump([x,hit.y-.02,z],.85+random()*.5,random,low?1:2)
          }
          if(hit.y<.40||hit.slope<.76||d<1.95)continue
          if(z<-130 && d>4 && hit.y>2 && seed<.29){
            const h=3.4+random()*4
            rocks.post([x,hit.y-.2,z],[x,hit.y+h*.74,z],.16,0x75513b)
            for(let j=0;j<3;j++){
              const y=hit.y+h*(.18+.19*j),r=h*(.26-.039*j)
              const end:Point=[x,y+.46*h,z]
              for(let k=0;k<7;k++){
                const at=(n:number):Point=>[x+r*Math.cos(phase+n*.898),y,z+r*Math.sin(phase+n*.898)]
                rocks.face([0x236352,0x317952,0x53904e][j],at(k),end,at(k+1))
              }
            }
            continue
          }
          const groveBias=.5+.5*Math.sin(x*.23+Math.cos(z*.34)*1.8)
          if(!sandbar && seed<.36+groveBias*.51){
            const palette=paletteCounter++
            const farHue=palmCanopy[palette%palmCanopy.length]
            if(!mangrove&&seed>.51&&d>3.2){
              const h=3.1+random()*2.8
              const type=treeTypes[palette%treeTypes.length]
              grove.add(x,hit.y-.06,z,h,type,shoreSeed+palette*131+Math.round(Math.abs(x+z)),palette)
              TreeGroveBuilder.addSilhouette(silhouette,x,hit.y-.06,z,h,type,phase,farHue)
            } else {
              const h=(mangrove?1.8:2.1)+random()*1.2
              edgeCover.bush([x,hit.y-.04,z],h*.40,palette,random)
              silhouette.rock([x,hit.y+h*.42,z],[h*.56,h*.44,h*.55],farHue,[.14,phase,.15])
            }
          } else {
            const patch=patchDensity(x,z)
            if(patch>.36) fan(fronds,[x,hit.y-.04,z],.33+random()*.39,phase,false)
            if(patch>.46){
              if(random()<(low?.28:.55)) detailCover.fern([x,hit.y-.02,z],.72+random()*.38,random)
              if(random()<(low?.22:.48)) detailCover.flower([x+.2,hit.y-.01,z-.2],.85+random()*.35,random)
            }
          }
        }
        const landmark=rocks.build('Shore outcrops',true,.93)
        const trees=new Group(),detail=new Group()
        const far=silhouette.build('Distant canopy silhouettes',false,.90)
        if(grove.count)trees.add(grove.build('Sector trees',time,false).group)
        if(edgeCover.count)trees.add(edgeCover.build('Coastal edge ground cover',time,false))
        if(detailCover.count)detail.add(detailCover.build('Coastal ferns and flowers',time,false))
        if(fronds.position.length)trees.add(makeFronds(fronds,time))
        // Keep the permanent relief, then add tree forms and finally small
        // flowers as the boat closes in on each 64 m sector.
        if(landmark.children.length)planting.add(landmark)
        if(far.children.length||fronds.position.length||grove.count||edgeCover.count){
          planting.add(far,trees,detail)
          sectors.push({x:x0+32,z:z0+32,silhouette:far,trees,detail})
        }
      }
    }
  }
  return {
    terrain,planting,vegetation,
    update(x:number,z:number,seconds:number){
      time.value=seconds
      for(const entry of sectors){
        const distance=(entry.x-x)**2+(entry.z-z)**2
        entry.trees.visible=distance<(entry.trees.visible?152:145)**2
        entry.silhouette.visible=!entry.trees.visible
        entry.detail.visible=distance<(entry.detail.visible?54:48)**2
      }
    },
  }
}
