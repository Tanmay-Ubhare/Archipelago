import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshDepthMaterial,
  MeshStandardMaterial, Raycaster, ShapeUtils, Vector2, Vector3 } from 'three'
import { beachClub, dressIsland, palm, PalmGrove } from './tropical'
import { coastalPalette } from './coastalPalette'
import { explorationSites, geographyCoasts } from './geography'
import { Geometry, randomSequence, type Point } from './geometry'
import { addRockCluster, coastalRockPalette } from './rockKit'
import type { Boundaries } from './collisions'
import { coastWind } from './coastWind'
import { coastalFoliage } from './foliage'
import { TreeGroveBuilder, type TreeType } from './treeKit'
import { GroundCoverBuilder, patchDensity } from './groundCover'
import { oliveGrassPalette } from './grass'
import { bankPlanting, placePlanting, plantCoast, type VegetationPlacement } from './vegetationLayout'

export const shoreSeed = 481307
type Bank = typeof geographyCoasts[number]
type Triangle = readonly [number, number, number]
const rockTints = [coastalPalette.laterite, 0xc2dede, 0xa5c6c9, 0xd7eee1]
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

function defineBank(bank: Bank, bounds: Boundaries) {
  const ring = bank.outline
  // These coordinates are the same coastline used in the chart and water SDF.
  bounds.shore(ring.map(([x,z])=>[x,0,z]))
  const plan=ring.map(([x,z])=>new Vector2(x,z))
  const pending=ShapeUtils.triangulateShape(plan,[]).map(([a,b,c]):Triangle=>[a,b,c])
  const faces: Triangle[]=[]
  const midpoints=new Map<number,number>()
  while(pending.length){
    let [a,b,c]=pending.pop()!
    const ab=plan[a].distanceToSquared(plan[b])
    const bc=plan[b].distanceToSquared(plan[c])
    const ca=plan[c].distanceToSquared(plan[a])
    if(Math.max(ab,bc,ca)<=6.25){
      faces.push([a,c,b])
      continue
    }
    if(bc>ab&&bc>=ca) [a,b,c]=[b,c,a]
    else if(ca>ab) [a,b,c]=[c,a,b]
    const key=Math.min(a,b)*65536+Math.max(a,b)
    let m=midpoints.get(key)
    if(m===undefined){
      m=plan.length
      midpoints.set(key,m)
      plan.push(plan[a].clone().lerp(plan[b],.5))
    }
    pending.push([a,m,c],[m,b,c])
  }
  const positions:number[]=[], colors:number[]=[]
  const drySand=new Color(0xfff4bd), wetSand=new Color(0xf5d5a9)
  const raised=new Color(0x429b58), cliff=new Color(coastalPalette.laterite), tint=new Color()
  const trail=new Color(0xffc87b)
  const highland=bank.name==='Western highlands'||bank.name==='Eastern highlands'||bank.name==='Clocktower ridge'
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
    if(highland){
      const ridge=Math.sin(x*.14+Math.sin(z*.16))*.5+.5
      height+=inland*Math.min(1,Math.max(0,(-z-123)/12))*ridge*ridge*3.8
    }
    if(bank.name==='Western highlands'){
      // Cut into the actual plateau so the mine floor and haul roads stay exposed.
      const r=Math.hypot(x+48,(z+120)*1.3)
      height=Math.min(height,.35+Math.max(0,r-7.7)*.49)
    }
    if(bank.name===explorationSites.fishing.name && Math.abs(z-bank.dz-5.5)<2.7 && x-bank.dx<105.5){
      const fit=Math.min(Math.max(0,(2.7-Math.abs(z-bank.dz-5.5))/.65),1)
      const terrace=Math.min(height,.98)
      height+=(terrace-height)*fit
    }
    positions.push(x,height,z)
    const exposed=Math.min(1,Math.max(0,(height-.39)/.89))
    tint.copy(wetSand).lerp(drySand,beach)
    if (bank.name !== 'Southwest sandbar') tint.lerp(cliff,exposed*.95).lerp(raised,Math.min(1, inland*1.9))
    if(highland){
      const path=x<0?-82+6*Math.sin(z*.21)+.36*(z+130):76+6*Math.cos(z*.24)-.42*(z+125)
      const fork=x<0?-141+5*Math.sin(x*.22):-140+6*Math.cos(x*.2)
      const distance=Math.min(Math.abs(x-path),Math.abs(z-fork))
      tint.lerp(trail,Math.min(1,Math.max(0,2.4-distance))*inland)
    }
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
    faces.push([a, sa, sb], [a, sb, b])
  }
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
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  const testPoint=new Vector3()
  for(const [index,bank] of geographyCoasts.entries()){
    const {dx,dz}=bank
    const mesh=defineBank(bank,bounds)
    terrain.add(mesh)
    mesh.updateMatrixWorld()
    // Frame the built terraces and the open side of the lagoon with palms.
    const groves:Partial<Record<Bank['name'],number[][]>>={
      'Turtle Atoll':[[-40,61,5,2,2],[-39,55,4,2.6,1.8],[-36,52,6,3.3,2],[-29,51,4.8,.3,2],
        [-24,51,5.2,-.3,1.2],[-19,54,5.9,-1,2],[-16,60,4,-.5,1.6]],
      'Temple beach':[[18,52,4.5,2,2],[20,49,6,1.4,1.5],[29,48,4.7,2,1.8],[33,50,5.8,.3,2]],
      'Fishing Village':[[99,0,4.7,2.7,1.7],[109,-7,6,1,2],[112,-6,5,2,1],[126,4,5,.3,2],[130,2,4,.8,2]],
      'Shipwreck headland':[[-86,38,6,2,2],[-83,33,6,1.6,1.6],[-78,31,5,.3,2],[-97,44,6,1.5,1.5]],
      'Lower harbour cape':[[-43,22,5.2,2.7,1.6],[-40,25,4.2,2.3,1.5],[-18,25,4.7,.3,1.8]],
      'Western highlands':[[-31,-129,5,.7,2],[-70,-121,5,2,2],[-129,-129,5,2.3,1]],
    }
    const palms=groves[bank.name]?.map(([x,z,...rest])=>[x+dx,z+dz,...rest])
    if(palms)terrain.add(dressIsland(mesh,time,palms,palms.flatMap(([x,z])=>
      [[x+.7,z+.55,1.2],[x-.65,z+.24,.88],[x+.15,z-.92,1.07]])))
    if (bank.name === 'Waterfall headland') {
      terrain.add(dressIsland(mesh, time, [[32,10,5.4,2,2],[34,6,4.7,4,1.3],[37,5,6,3.7,2.2],
        [40,8,4,3.1,1.2],[56,9,6.1,.1,1.7],[59,12,4.6,.3,2]].map(([x,z,...rest])=>[x+dx,z+dz,...rest]),
        [[32,9,1.4],[33,10,1],[34,5,1.2],[36,4,1.3],[38,5,1.1],[39,6,1.3],[33,6,1.25]].map(([x,z,r])=>[x+dx,z+dz,r])))
    }
    const composition = bankPlanting[bank.name]
    if (composition) vegetation.push(plantCoast(mesh, bank, placePlanting(composition,dx,dz), bounds))
    const random=randomSequence(shoreSeed+index*1973)
    const mangrove=/mangrove/i.test(bank.name)
    const sandbar=/sandbar/i.test(bank.name)
    const cell=mangrove?2.85:3.6, sectorSize=64
    const sample=(x:number,z:number)=>{
      ray.ray.origin.set(x,16,z)
      const hit=ray.intersectObject(mesh,false)[0]
      if(!hit || !hit.face) return
      testPoint.copy(hit.face.normal)
      return { y:hit.point.y, slope:Math.abs(testPoint.y) }
    }
    if(bank.name==='Lower harbour cape'){
      const hedges=new GroundCoverBuilder(low)
      for(const [x,z] of [[-39,25],[-37,29],[-33,30],[-30,30],[-25,31],[-21,30]]){
        for(let i=-2;i<=2;i++){
          const u=x+dx+i*.58,y=sample(u,z+dz)?.y
          if(y===undefined||y<.4)continue
          hedges.bush([u,y-.1,z+dz],1.25,i+2,random)
          hedges.flower([u,y+.21,z+dz+.25],1.07,random)
        }
      }
      planting.add(hedges.build('Field hedges',time,true))
    }
    if(bank.name==='Southwest sandbar'){
      const club=beachClub((x,z)=>sample(x+dx,z+dz))
      club.position.set(dx,0,dz)
      terrain.add(club)
    }
    if(bank.name===explorationSites.fishing.name){
      const landing=new Geometry()
      const east=explorationSites.fishing.pier[2]
      const tread=.53, z=5.5+dz, end=sample(east+tread*5,z)?.y??1.45
      for(let i=0;i<5;i++){
        const x=east+(i+.5)*tread, soil=sample(x,z)
        if(!soil)continue
        const y=Math.max(soil.y+.075,1.09+(end-1.09)*(i+1)/5)
        const base=Math.min(soil.y-.16,y-.10)
        landing.beveledBox([x,(y+base)/2,z],[tread+.035,y-base,2.55],rockTints[i%4])
        for(const side of [-1,1]){
          landing.beveledBox([x,(y+base)/2+.025,z+side*1.31],
            [tread+.016,y-base+.085,.28],rockTints[(i+1)%4])
        }
      }
      planting.add(landing.build('Fishing Village retaining steps',true,.91))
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
          if ((bank.name==='Fishing Village' && localX<119 && localZ>-5 && localZ<8) ||
              (bank.name==='Home harbour wall' && x<27) ||
              (bank.name==='Western highlands' && (Math.hypot(x+117,z+133)<12 || Math.hypot(x+48,(z+120)*1.3)<18)) ||
              (bank.name==='Volcano island' && Math.hypot(x-2,z+174)<18) ||
              (bank.name==='Lower harbour cape' && Math.abs(localX+25)<19 && localZ>19) ||
              (bank.name==='Shipwreck headland' && Math.abs(localX+84)<14 && Math.abs(localZ-40)<8))continue
          if(bank.name===explorationSites.fishing.name && localX<108 && Math.abs(localZ-5.5)<3.6)continue
          if(/waterfall/i.test(bank.name)&&Math.abs(localX-44)<4&&localZ>11)continue
          if(/shipwreck/i.test(bank.name)&&localX>-81&&localZ>34&&localZ<47)continue
          if(!sandbar&&d>1.25&&seed<.20&&hit.y>.08){
            const r=Math.min(d*.45,.55+random()*.85)
            addRockCluster(rocks,x,hit.y-.10,z,r,random,hit.y<.28?[0x81afbd,0x91bbc1,0xb2d6d7]:coastalRockPalette,low)
          }
          if (composition && (bank.name !== explorationSites.fishing.name || localX < 115)) continue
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
