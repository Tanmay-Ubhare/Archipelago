import { BoxGeometry, CanvasTexture, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry,
  Quaternion, Raycaster, SRGBColorSpace, Vector2, Vector3, type Group } from 'three'
import type { Docking } from './docking'
import { ShowcaseState } from './showcaseState'

export function createContact(host:HTMLElement, office:Group, docking:Docking, signal:AbortSignal) {
  const reader=host.querySelector<HTMLDialogElement>('#dock-reader')!
  const links=[...reader.querySelectorAll<HTMLAnchorElement>('[data-page="contact"] a')]
  const state=new ShowcaseState([])
  const lens=new PerspectiveCamera()
  const forward=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI/2)
  const eye=office.position.clone().add(new Vector3(3.65,2.96,0))
  const brass=new MeshBasicMaterial({color:0xd99845})
  function plaque(text:string,x:number,y:number,w:number,h:number,color:string,icon='') {
    const paint=document.createElement('canvas')
    paint.width=1024
    paint.height=Math.round(1024*h/w)
    const ctx=paint.getContext('2d')!
    ctx.fillStyle=color
    ctx.fillRect(0,0,1024,paint.height)
    ctx.translate(0,paint.height/2)
    ctx.fillStyle='#fff5d8'
    ctx.textBaseline='middle'
    ctx.textAlign='center'
    ctx.font=icon?'bold 129px system-ui':'bold 76px Georgia'
    ctx.fillText(text,icon?618:512,0,icon?646:934)
    if(icon) {
      ctx.beginPath()
      ctx.roundRect(65,-87,174,174,31)
      ctx.fill()
      ctx.fillStyle=color
      ctx.font='bold 103px system-ui'
      ctx.fillText(icon,152,0,150)
    }
    const map=new CanvasTexture(paint)
    map.colorSpace=SRGBColorSpace
    signal.addEventListener('abort',()=>map.dispose(),{once:true})
    const rim=new Mesh(new BoxGeometry(w+.054,h+.056,.16),brass)
    const face=new Mesh(new PlaneGeometry(w,h),new MeshBasicMaterial({map,toneMapped:false}))
    rim.position.set(x,y,-.06)
    face.position.z=.084
    rim.add(face)
    office.add(rim)
    return face
  }
  plaque('TANMAY UBHARE',0,3.65,3.88,.55,'#16383c')
  const width=3.96/links.length
  const keys=links.map((link,i)=>{
    link.target='_blank'
    link.rel='noopener noreferrer'
    const title=link.firstChild!.textContent!.trim()
    const key=plaque(title+' ↗',(i-(links.length-1)/2)*width,2.89,width-.1,.72,
      title==='LinkedIn'?'#125987':'#163941',title==='LinkedIn'?'in':title==='GitHub'?'</>':'↗')
    return key
  })
  const ray=new Raycaster(),point=new Vector2()
  function hit(event:MouseEvent) {
    point.set(event.clientX/reader.clientWidth*2-1,1-event.clientY/reader.clientHeight*2)
    ray.setFromCamera(point,lens)
    const result=ray.intersectObjects(keys,false)[0]
    return result ? keys.indexOf(result.object as typeof keys[number]) : -1
  }
  let down=-1
  function feedback(index=-1) {
    keys.forEach((key,i)=>{
      key.material.color.setHex(i===down?0xffae54:i===index?0xffdb88:0xffffff)
      key.parent!.position.z=i===down?-.1:-.06
    })
  }
  for(const type of ['pointerdown','pointermove','pointerup'] as const)
    reader.addEventListener(type,e=>{
      if(state.mode!=='active'||!e.isPrimary)return
      const index=hit(e)
      if(type==='pointerdown')down=index
      if(type==='pointerup')down=-1
      feedback(index)
    },{signal})
  for(const type of ['pointerleave','pointercancel','close'])reader.addEventListener(type,()=>{
    down=-1
    feedback()
  },{signal})
  links.forEach((link,i)=>{
    link.addEventListener('focus',()=>feedback(i),{signal})
    link.addEventListener('blur',()=>feedback(),{signal})
    link.addEventListener('click',e=>{
      if(state.mode!=='active'||(e.detail && hit(e)!==i))e.preventDefault()
    },{signal})
  })
  let previous=''
  return (camera:PerspectiveCamera,dt:number,reduced:boolean)=>{
    const open=docking.destination?.id==='lighthouse' && docking.mode==='reading'
    if(!open && !state.progress)return camera
    state.frame(open,dt,reduced)
    const t=state.progress
    const {width:w,height:h}=camera.view!
    const layout=w+'/'+h+'/'+state.mode
    const focal=Math.min(w*.81,h*.54)
    const centre=h*.705
    if(layout!==previous){
      previous=layout
      reader.classList.toggle('connected',state.mode==='active')
      const scale=focal/(3.65-.024)
      keys.forEach((key,i)=>{
        const x=key.parent!.position.x
        Object.assign(links[i].style,{
          left:w/2+(x-(width-.1)/2)*scale+'px',top:centre-.29*scale+'px',
          width:(width-.1)*scale+'px',height:.72*scale+'px',
        })
      })
    }
    if(!t)return camera
    const mix=t*t*(3-2*t)
    lens.position.copy(camera.position).lerp(eye,mix)
    lens.quaternion.copy(camera.quaternion).slerp(forward,mix)
    lens.fov=camera.fov
    lens.near=camera.near
    lens.far=camera.far
    lens.zoom=camera.zoom*(1-mix)+mix*2*focal*Math.tan(camera.fov*Math.PI/360)/h
    lens.setViewOffset(w,h,camera.view!.offsetX*(1-mix),camera.view!.offsetY*(1-mix)+(h/2-centre)*mix,w,h)
    return lens
  }
}
