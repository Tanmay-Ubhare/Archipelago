import { DataTexture, InstancedMesh, LinearFilter, Matrix4, RedFormat, Vector3, type Object3D } from 'three'
import { region } from './oceanFields'

type Point = readonly [x:number, z:number]

// Slice each faceted rock at the mean water level. The horizontal hull used
// by collision includes the full rock and would leave foam around dry edges.
function rockWaterline(mesh:InstancedMesh,matrix:Matrix4):Point[]{
  const vertices=mesh.geometry.getAttribute('position')
  const index=mesh.geometry.index
  const triangle=[new Vector3(),new Vector3(),new Vector3()]
  const points=new Map<string,Point>()
  for(let i=0;i<(index?.count??vertices.count);i+=3){
    for(let k=0;k<3;k++)triangle[k].fromBufferAttribute(vertices,index?index.getX(i+k):i+k).applyMatrix4(matrix)
    for(let k=0;k<3;k++){
      const a=triangle[k], b=triangle[(k+1)%3]
      if((a.y<0)===(b.y<0))continue
      const t=a.y/(a.y-b.y)
      const x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t
      points.set(`${x.toFixed(4)},${z.toFixed(4)}`,[x,z])
    }
  }
  const ring=[...points.values()]
  if(ring.length<3)return []
  const x=ring.reduce((sum,p)=>sum+p[0],0)/ring.length
  const z=ring.reduce((sum,p)=>sum+p[1],0)/ring.length
  return ring.sort((a,b)=>Math.atan2(a[1]-z,a[0]-x)-Math.atan2(b[1]-z,b[0]-x))
}

export function bakeWaterContacts(objects:readonly Object3D[], low:boolean){
  const density=low?4:6
  const width=region.width*density,height=region.depth*density
  const data=new Uint8Array(width*height).fill(255)
  const matrix=new Matrix4()
  function stamp(west:number,north:number,east:number,south:number,distance:(x:number,z:number)=>number){
    const left=Math.max(0,Math.ceil((west-.46-region.x)*density-.5))
    const right=Math.min(width-1,Math.floor((east+.46-region.x)*density-.5))
    const top=Math.max(0,Math.ceil((north-.46-region.z)*density-.5))
    const bottom=Math.min(height-1,Math.floor((south+.46-region.z)*density-.5))
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const x=region.x+(i+.5)/density,z=region.z+(j+.5)/density
      const sample=Math.round(255*Math.min(1,Math.max(0,.5+distance(x,z))))
      const offset=j*width+i
      data[offset]=Math.min(data[offset],sample)
    }
  }
  for(const object of objects){
    object.updateWorldMatrix(true,true)
    object.traverse(mesh=>{
      if(!(mesh instanceof InstancedMesh)||mesh.userData.moving)return
      const type=mesh.geometry.type
      if(type!=='CylinderGeometry'&&type!=='DodecahedronGeometry'&&!mesh.userData.isRock)return
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix)
        matrix.premultiply(mesh.matrixWorld)
        const m=matrix.elements, x=m[12],y=m[13],z=m[14]
        if(type==='CylinderGeometry'){
          const h=m[5], radius=Math.hypot(m[0],m[2])
          if(h<.35||radius<.075||Math.abs(y)>=h/2||Math.hypot(m[4],m[6])>h*.12)continue
          const px=x-m[4]*y/h,pz=z-m[6]*y/h
          stamp(px-radius,pz-radius,px+radius,pz+radius,(u,v)=>Math.hypot(u-px,v-pz)-radius)
        }else{
          if(Math.abs(y)>Math.hypot(m[1],m[5],m[9]))continue
          const ring=rockWaterline(mesh,matrix)
          if(!ring.length)continue
          const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
          stamp(Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs),(u,v)=>{
            let inside=true, nearest=Infinity
            for(let k=0;k<ring.length;k++){
              const [ax,az]=ring[k], [bx,bz]=ring[(k+1)%ring.length]
              const dx=bx-ax,dz=bz-az,ux=u-ax,vz=v-az
              if(dx*vz-dz*ux<0)inside=false
              const t=Math.min(1,Math.max(0,(dx*ux+dz*vz)/(dx*dx+dz*dz)))
              nearest=Math.min(nearest,(ux-t*dx)**2+(vz-t*dz)**2)
            }
            return Math.sqrt(nearest)*(inside?-1:1)
          })
        }
      }
    })
  }
  const field=new DataTexture(data,width,height,RedFormat)
  field.magFilter=field.minFilter=LinearFilter
  field.needsUpdate=true
  return field
}
