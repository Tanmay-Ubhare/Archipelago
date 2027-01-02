import { Color, DirectionalLight, ExtrudeGeometry, HemisphereLight, InstancedMesh, Mesh,
  MeshStandardMaterial, OrthographicCamera, Scene, Shape, type WebGLRenderer } from 'three'
import { Geometry, randomSequence } from '../terrain/geometry'
import { channel, coasts, destinations, radius, world, yardFrame } from '../world/world'
import { frame, available } from './chart'
import { raceCircuit } from './routes'
import { buildLandmarks } from '../world/landmarks'
import { landmarks, slurperShoal } from '../world/geography'
import { alpinePeaks } from '../terrain/alpineRange'
import { raceRails } from '../racing/raceRails'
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
    const top=c===slurperShoal?0xf3d49d:0x77a644
    for(const [y,bevel,color] of [[-3.8,3.5,0x0a4859],[-2.3,2.45,0x26afaf],[-.67,1.04,0xffd491],[1,.4,top]]){
      const geometry=new ExtrudeGeometry(shape,{depth:1.04,bevelSegments:2,bevelSize:bevel,bevelThickness:.41})
      const mesh=new Mesh(geometry,new MeshStandardMaterial({color,flatShading:true}))
      mesh.rotation.x=-Math.PI/2
      if(y< -3)mesh.position.x=1.6
      mesh.position.y=y
      stage.add(mesh)
    }
    if(c===slurperShoal)continue
    if('name' in c && c.name==='Eastern highlands'){
      for(const [x,z,w,d,h] of alpinePeaks){
        miniature.rock([x,2,z],[w*.62,h*.52,d*.63],0x8c8178)
        if(h>=19)miniature.rock([x,2+h*.44,z],[w*.24,h*.16,d*.25],0xf3f5fa)
      }
      continue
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
    if(d.id==='open-source'){
      for(const [u,v,w,depth,h] of [[-72,-30.8,11,11,9],[-60.72,-20.3,8.5,10.3,6]]){
        const center=yardFrame.point(u,v)
        miniature.box([center.x,h/2+1,center.z],[w,h-2,depth],0x94603b)
        for(const side of [-1,1])miniature.box([center.x+side*w*.25,h+.81,center.z],
          [w*.64,.56,depth+.78],0xc59059,[0,0,-side*.49])
      }
      const bow=yardFrame.point(-72,-12.4)
      for(let i=0;i<9;i++){
        const r=1.3+1.62*Math.sin(i*Math.PI/9)
        miniature.ring([bow.x,4.5,bow.z-i*1.45],[r,2.44,1],gold)
      }
    }else if(d.id==='technology'){
      miniature.rock([x,4.51,z],[11,5.1,9.47],0xae7954)
      miniature.post([x,7,z],[x,8.21,z],7.54,0xd4b895)
      miniature.post([x,8.21,z],[x,13.74,z],5.12,cream)
      miniature.post([x,13.74,z],[x,14.17,z],5.29,0x65727b)
      miniature.rock([x,14,z],[5.26,5.06,5.18],0xf2f3eb)
      miniature.post([x,15,z],[x+1.86,18.22,z+6.28],.81,0x425767)
      miniature.box([x-8,3.2,z+10.56],[8.27,.52,1.98],0x9f6433)
      miniature.rock([x-11.2,4.44,z-3.2],[11.2,5.1,7.47],0x8fa34b)
      miniature.box([x-13.8,5.33,z+3.67],[4.58,6.8,1.12],0x74d3d3,[-.23,0,0])
    }else if(d.id==='lighthouse'){
      const {x:u,z:v}=world.lighthouse.boundaries.land
      miniature.post([u,1.86,v],[u,5.72,v],11.9,0x836d58)
      miniature.post([u,5.72,v],[u,6.16,v],11.36,0x91ad48)
      miniature.box([u-2.43,7.84,v+2.12],[6.1,3.52,4.7],cream)
      for(const s of [-1,1])miniature.box([u-2.43,10.62,v+2.12+s*1.34],[6.7,.37,3.41],red,[s*.64,0,0])
      const tx=u+3.32,tz=v+3.36
      for(let i=0;i<5;i++)miniature.post([tx,6.16+i*2.58,tz],[tx,8.74+i*2.58,tz],2.78-i*.165,i%2?cream:red)
      miniature.post([tx,19.06,tz],[tx,19.76,tz],2.75,0x37434c)
      miniature.post([tx,19.76,tz],[tx,23.85,tz],1.57,cream)
      miniature.rock([tx,23.96,tz],[1.91,1.19,1.91],red)
    }else if(d.id==='experience'){
      const x=world.experience.boundaries.land.x,z=world.experience.boundaries.land.z
      miniature.box([x-2,2,z],[17,3,23],0xdac4a4)
      for(const [u,v,w,h,d] of [[3,0,5,6,21],[-3,-10,11,6,4],[-4,10,9,3,4]]){
        miniature.box([x+u,3.5+h/2,z+v],[w,h,d],cream)
        miniature.box([x+u,4+h,z+v],[w+.45,1,d+.45],red)
      }
      miniature.box([x,10.5,z],[3.9,15,3.9],0xce855f)
      miniature.post([x-2,13,z],[x-2.2,13,z],1.16,cream)
      for(let i=0;i<6;i++)miniature.box([x,18.4+i*.69,z],[4.3-i*.72,.78,4.3-i*.72],red)
    }else if(d.id==='projects'){
      const shedZ=-89.68
      miniature.box([x,5,shedZ],[13.8,6.75,24.64],cream)
      miniature.box([x,10,shedZ],[4.3,2.82,24.7],0x52606a)
      for(const side of [-1,1]){
        miniature.box([x+side*4.6,9.15,shedZ],[5.75,.49,25.4],0x81868a,[0,0,-side*.337])
        miniature.box([x+side*1.11,11.55,shedZ],[2.5,.47,25.4],0x979b99,[0,0,-side*.318])
        miniature.box([x+side*3.4,4.2,-77.3],[4.24,4.2,.35],0x495964)
      }
      const {x:u,z:v}=channel.crane
      miniature.post([u,2,v],[u,9,v],1.15,gold)
      miniature.post([u,9,v],[u-9.6,16.6,v],.68,gold)
      miniature.post([u-9.6,16.6,v],[u-9.6,5,v],.19,0x442e25)
      miniature.box([u-9.6,4,v],[2,2,2],0xb17d49)
    }else{
      miniature.beveledBox([x,4,z],[10,4,6],cream)
      for(const s of [-1,1])miniature.box([x,6.6,z+s*1.5],[11,.8,4],red,[s*.45,0,0])
    }
    if(d.id!=='projects'&&d.id!=='experience'&&d.id!=='technology'&&d.id!=='lighthouse')for(let i=-1;i<=1;i++)miniature.box([x+i*3,4.1,z+3.1],[1.24,2.6,.33],0x254650)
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
