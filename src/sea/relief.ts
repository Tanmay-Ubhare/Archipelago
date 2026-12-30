import { Color, DirectionalLight, ExtrudeGeometry, HemisphereLight, InstancedMesh, Mesh,
  MeshStandardMaterial, OrthographicCamera, Scene, Shape, type WebGLRenderer } from 'three'
import { Geometry, randomSequence } from './geometry'
import { coasts, destinations, radius, world } from './world'
import { frame, available } from './chart'
import { raceCircuit } from './routes'
import { buildLandmarks } from './landmarks'
import { landmarks } from './geography'
import { addCrossings, raceRails } from './crossings'
import type { Pose } from './simulation'

// One metre in the ocean is one unit on the chart. Compensate the inclined
// orthographic view so the water plane stays registered to the HTML hit areas.
export function relief(signal:AbortSignal){
  const stage=new Scene()
  stage.background=new Color(0x095977)
  const camera=new OrthographicCamera(-1,1,1,-1,.1,800)
  const sun=new DirectionalLight(0xffefd4,2.35)
  sun.position.set(-130,200,76)
  stage.add(sun,new HemisphereLight(0xfff9eb,0x96c4d2,1.62))
  const miniature=new Geometry(), random=randomSequence(42)
  const gold=0xf0ae44,red=0xd4552a,cream=0xffe8b9
  // Cast the shadow below each sand rim into the enamel water without a shadow map.
  for(const c of coasts){
    if(c===world.projects.boundaries.land){
      miniature.box([c.x,1,c.z],[c.rx*2,2,c.rz*2],0xcbbca4)
      continue
    }
    const points=c.outline??Array.from({length:48},(_,i)=>{
      const a=i*Math.PI/24,r=radius(a,c.x)
      return [c.x+c.rx*r*Math.cos(a),c.z+c.rz*r*Math.sin(a)]
    })
    const shape=new Shape()
    points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z))
    shape.closePath()
    for(const [y,bevel,color] of [[-3.8,3.5,0x0a4859],[-2.3,2.45,0x26afaf],[-.67,1.04,0xffd491],[1,.4,0x77a644]]){
      const geometry=new ExtrudeGeometry(shape,{depth:1.04,bevelSegments:2,bevelSize:bevel,bevelThickness:.41})
      const mesh=new Mesh(geometry,new MeshStandardMaterial({color,flatShading:true}))
      mesh.rotation.x=-Math.PI/2
      if(y< -3)mesh.position.x=1.6
      mesh.position.y=y
      stage.add(mesh)
    }
    // Interior-only planting for concave shorelines.
    for(let i=0;i<Math.min(430,c.rx*c.rz*.62);i++){
      const x=c.x+(random()*2-1)*c.rx,z=c.z+(random()*2-1)*c.rz
      let inside=false
      for(let j=0,k=points.length-1;j<points.length;k=j++){
        const [u,v]=points[j],[a,b]=points[k]
        if((v>z)!==(b>z)&&x<(a-u)*(z-v)/(b-v)+u)inside=!inside
      }
      if(!inside || Object.values(landmarks).some(({anchor})=>Math.hypot(anchor.x-x,anchor.z-z)<10))continue
      const r=.8+random()*1.86
      miniature.rock([x,2.5,z],[r,r*1.27,r],[0x366138,0x537f33,0xacc644,0x217563,0xd77643][i%5],[0,i,.1])
    }
  }
  const pins=new Map<string,ReturnType<Geometry['build']>>()
  const sights=buildLandmarks()
  sights.update(0)
  sights.coast.position.y=2.5
  stage.add(sights.coast)
  for(const d of destinations){
    if(!available(d.id))continue
    for(const [a,b,c,e] of d.boundaries.piers)miniature.box([(a+c)/2,2,(b+e)/2],[c-a,1,e-b],0xad7241)
    const {x,z}=d.focus
    miniature.beveledBox([x,4,z],[10,4,6],cream)
    for(const s of [-1,1])miniature.box([x,6.6,z+s*1.5],[11,.8,4],red,[s*.45,0,0])
    if(d.id==='technology')miniature.rock([x,7,z],[4.3,4.1,4.3],0xa3c4c4)
    if(d.id==='lighthouse'||d.id==='experience'){
      for(let i=0;i<5;i++)miniature.post([x,5+i*2,z],[x,7+i*2,z],2-i*.13,
        i%2||d.id==='experience'?cream:red)
      miniature.rock([x,15,z],[2.1,1.8,2.1],red)
    }
    if(d.id==='projects'){
      miniature.post([x-9,2,z],[x-9,11,z],1.15,gold)
      miniature.post([x-9,11,z],[x-16,16,z],.68,gold)
      miniature.post([x-16,16,z],[x-16,10,z],.26,0x442e25)
    }
    if(d.id==='open-source')for(let j=0;j<6;j++)miniature.ring([x-13+j*1.4,5,z],[3,3,1],gold,[0,Math.PI/2,0])
    for(let i=-1;i<=1;i++)miniature.box([x+i*3,4.1,z+3.1],[1.24,2.6,.33],0x254650)
    if(d.id==='home'){
      for(const dx of [-6,6]){
        miniature.box([x+dx,4,z],[3.7,4.1,5.4],cream)
        miniature.box([x+dx,6.5,z],[4.4,1.2,6],red)
      }
    }
    const pin=new Geometry()
    pin.post([0,-5,0],[0,2,0],.47,gold)
    pin.box([0,2,0],[4,2,4],0x3f2d24,[0,.785,0])
    pin.box([0,3,0],[3.1,1,3.1],cream,[0,.785,0])
    const flag=pin.build(d.name,false)
    flag.position.set(d.marker.x,2,d.marker.z)
    stage.add(flag)
    pins.set(d.id,flag)
  }
  addCrossings(miniature)
  raceRails(miniature)
  for(let i=1;i<raceCircuit.length;i++){
    const a=raceCircuit[i-1],b=raceCircuit[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/5)
    for(let j=0;j<n;j++)miniature.rock([a.x+(b.x-a.x)*j/n,.1,a.z+(b.z-a.z)*j/n],[.7,.51,.7],(i+j)%2?cream:red)
  }
  const vessel=new Geometry()
  vessel.beveledBox([0,1,0],[4,2,7],cream)
  vessel.beveledBox([0,2,-1],[3,.7,3],red)
  vessel.box([0,1,3.7],[2,2,1],0x243245)
  const launch=vessel.build('Current heading',false)
  stage.add(launch,miniature.build('Enamel coast and harbour models',false))
  signal.addEventListener('abort',()=>stage.traverse(m=>{
    if(m instanceof InstancedMesh)m.dispose()
    if(m instanceof Mesh){m.geometry.dispose();m.material.dispose()}
  }),{once:true})
  return (renderer:WebGLRenderer,plot:HTMLElement,pose:Pose,selection:string|undefined,zoom:number)=>{
    const r=plot.getBoundingClientRect(),canvas=renderer.domElement
    const x=frame.x+frame.width/2,z=frame.z+frame.height/2
    camera.position.set(x,300,z+289)
    camera.lookAt(x,0,z)
    camera.right=frame.width/(2*zoom)
    camera.left=-camera.right
    camera.top=frame.height*.72/(2*zoom)
    camera.bottom=-camera.top
    camera.updateProjectionMatrix()
    for(const [id,pin] of pins)pin.position.y=id===selection?7:2
    launch.position.set(pose.x,1,pose.z)
    launch.rotation.y=-pose.yaw
    renderer.setClearColor(0x16363c)
    renderer.clear()
    const y=canvas.clientHeight-r.bottom
    renderer.setViewport(r.x,y,r.width,r.height)
    renderer.setScissor(r.x,y,r.width,r.height)
    renderer.setScissorTest(true)
    renderer.render(stage,camera)
    renderer.setScissorTest(false)
    renderer.setViewport(0,0,canvas.clientWidth,canvas.clientHeight)
  }
}
