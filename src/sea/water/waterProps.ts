import { Group, Mesh, MeshBasicMaterial, RingGeometry, type Scene } from 'three'
import { hull } from '../navigation/collisions'
import { Geometry } from '../terrain/geometry'
import type { Pose } from '../navigation/simulation'

type Height = (x:number,z:number)=>number
export class FloatingBody {
  x:number
  z:number
  vx=0
  vz=0
  turn=0
  yaw=0
  tip=0
  ripple=0
  constructor(readonly anchorX:number,readonly anchorZ:number,readonly radius:number,readonly leash:number) {
    this.x=anchorX
    this.z=anchorZ
  }
  step(boat:Pose,speed:number,dt:number) {
    const sin=Math.sin(boat.yaw),cos=Math.cos(boat.yaw)
    const dx=this.x-boat.x,dz=this.z-boat.z
    if(Math.abs(dx)<8&&Math.abs(dz)<8) {
      let depth=0,nx=0,nz=0
      for(const [forward,right,radius] of hull) {
        const x=dx-forward*sin-right*cos,z=dz+forward*cos-right*sin
        const span=Math.hypot(x,z)
        const overlap=this.radius+radius-span
        if(overlap<=depth)continue
        depth=overlap
        nx=span>.001?x/span:cos
        nz=span>.001?z/span:sin
      }
      if(depth>0){
        const strike=Math.min(1.35,depth*2.1+Math.abs(speed)*.16)
        const goal=Math.max(0,strike-this.vx*nx-this.vz*nz)
        this.vx+=nx*goal
        this.vz+=nz*goal
        this.tip=Math.min(.29,this.tip+Math.abs(speed)*.04+depth*.05)
        this.turn+=(nx*cos+nz*sin)*goal*.95
        if(goal>.39)this.ripple=1
      } else {
        const wave=wakeStrength(boat,speed,this.x,this.z)
        this.vx+=dx*wave*dt*.37
        this.vz+=dz*wave*dt*.37
        this.tip=Math.min(.29,this.tip+wave*dt*.55)
      }
    }
    const damp=Math.exp(-dt*2.4)
    this.vx=(this.vx+(this.anchorX-this.x)*dt*.54)*damp
    this.vz=(this.vz+(this.anchorZ-this.z)*dt*.54)*damp
    this.x+=this.vx*dt
    this.z+=this.vz*dt
    const offsetX=this.x-this.anchorX,offsetZ=this.z-this.anchorZ
    const distance=Math.hypot(offsetX,offsetZ)
    if(distance>this.leash) {
      const x=offsetX/distance,z=offsetZ/distance
      this.x=this.anchorX+x*this.leash
      this.z=this.anchorZ+z*this.leash
      const outward=Math.max(0,this.vx*x+this.vz*z)
      this.vx-=outward*x
      this.vz-=outward*z
    }
    this.turn*=damp
    this.yaw+=this.turn*dt
    this.tip*=Math.exp(-dt*2.1)
    this.ripple=Math.max(0,this.ripple-dt*1.95)
  }
}

export function wakeStrength(boat:Pose,speed:number,x:number,z:number) {
  if(Math.abs(speed)<1.1)return 0
  const dx=x-boat.x,dz=z-boat.z, sin=Math.sin(boat.yaw),cos=Math.cos(boat.yaw)
  const stern=(dz*cos-dx*sin)*Math.sign(speed)
  const side=Math.abs(dx*cos+dz*sin)
  if(stern<1.6||stern>7||side>4.3)return 0
  return Math.min(1,Math.abs(speed)*.095)*Math.max(0,1-side/4.4)*(1-stern/7)
}

type Entry = { body:FloatingBody; model:Group; ring?:Mesh<RingGeometry,MeshBasicMaterial>; collar:Mesh<RingGeometry,MeshBasicMaterial> }
export function floatingProps(scene:Scene) {
  const entries:Entry[]=[]
  const rings=new RingGeometry(.77,1,28).rotateX(-Math.PI/2)
  const collars=new RingGeometry(.86,1.08,24).rotateX(-Math.PI/2)
  function add(model:Group,x:number,z:number,radius:number,leash:number,foam=false){
    const body=new FloatingBody(x,z,radius,leash)
    model.position.set(x,0,z)
    scene.add(model)
    const ring=foam?new Mesh(rings,new MeshBasicMaterial({color:0xf6f1ea,transparent:true,depthWrite:false})):undefined
    if(ring){ring.visible=false;scene.add(ring)}
    const collar=new Mesh(collars,new MeshBasicMaterial({color:0xf6f1ea,transparent:true,opacity:.32,depthWrite:false}))
    collar.position.set(x,.03,z)
    collar.scale.setScalar(Math.max(.35,radius*1.35))
    scene.add(collar)
    entries.push({body,model,ring,collar})
  }
  const staves=[0x995e35,0xb27843,0x8e5835,0xa66b3e]
  for(const [kind,x,z] of [['barrel',3.7,-7.8],['crate',30,28],['float',-44,24],['barrel',-67,9]] as const){
    const g=new Geometry()
    if(kind==='barrel'){
      for(let i=0;i<14;i++){
        const a=i*Math.PI/7,s=Math.sin(a),c=Math.cos(a)
        g.post([s*.408,-.35,c*.408],[s*.465,.05,c*.465],.103,staves[i%4])
        g.post([s*.465,.05,c*.465],[s*.404,.49,c*.404],.103,staves[i%4])
      }
      g.post([0,-.33,0],[0,.47,0],.414,0x89603e)
      for(const y of [-.19,.3])g.ring([0,y,0],[.491,.491,.22],0x475053,[Math.PI/2,0,0])
      g.ring([0,.482,0],[.428,.428,.16],0xc39461,[Math.PI/2,0,0])
    }else if(kind==='crate'){
      for(let i=0;i<5;i++)g.box([i*.204-.408,.067,0],[.198,.63,.84],staves[i%4])
      for(const side of [-1,1])g.box([side*.36,.193,0],[.124,.463,.9],0xc2945f)
      g.box([0,.4,.03],[.15,.09,.9],0xbf8a55,[0,.64,0])
    }else{
      g.rock([0,.06,0],[.43,.34,.43],0xe2a455)
      g.ring([0,.31,0],[.15,.15,.22],0x57473c,[Math.PI/2,0,0])
    }
    add(g.build('Loose '+kind,false),x,z,.53,1.55,true)
  }
  return {
    add,
    step(pose:Pose,speed:number,dt:number) {
      if(!dt)return
      for(const {body} of entries)body.step(pose,speed,dt)
    },
    clearRipples() {
      for(const {body} of entries)body.ripple=0
    },
    update(height:Height,time:number,reduced:boolean,pose:Pose) {
      for(const {model,body,ring,collar} of entries) {
        if(Math.abs(body.x-pose.x)>92||Math.abs(body.z-pose.z)>92)continue
        const {x,z}=body
        const water=height(x,z)
        model.position.set(x,water,z)
        model.rotation.y=body.yaw
        model.rotation.x=reduced?0:.55*Math.atan(height(x,z-.5)-height(x,z+.5))+body.tip*Math.cos(time*6.4+x)
        model.rotation.z=reduced?0:.55*Math.atan(height(x+.5,z)-height(x-.5,z))+body.tip*Math.sin(time*6.4+z)
        const pulse=reduced?0:.5+.5*Math.sin(time*2.2+x*.7+z*.5)
        collar.position.set(x,water+.025,z)
        collar.scale.setScalar(Math.max(.35,body.radius*(1.28+.18*pulse)))
        collar.material.opacity=.26+.16*pulse
        if(ring){
          ring.visible=body.ripple>.02&&!reduced
          if(ring.visible){
            ring.position.set(x,water+.085,z)
            ring.scale.setScalar(.63+(1-body.ripple)*.51)
            ring.material.opacity=body.ripple*.36
          }
        }
      }
    },
  }
}
