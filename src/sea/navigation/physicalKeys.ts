import { BoxGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector2, type Camera, type Object3D } from 'three'
import type { Point } from '../terrain/geometry'

// Keep the hit volume fixed as the visible cap moves. Native controls own the action
// so focus, modifier keys and assistive technology use the same route as a ray hit.
export function physicalKeys(surface: HTMLElement, camera: Camera, enabled:()=>boolean, signal:AbortSignal) {
  const ray=new Raycaster(), point=new Vector2()
  const shape=new BoxGeometry(), material=new MeshBasicMaterial({visible:false})
  const hits:Mesh[]=[]
  let startX=0,startY=0
  let hover:Mesh|undefined, pressed:Mesh|undefined
  function hit(event:PointerEvent) {
    if (!enabled() || !event.isPrimary || (event.target as Element).closest('a,button,summary,.skill-ledger')) return
    const r=surface.getBoundingClientRect()
    point.set(2*(event.clientX-r.left)/r.width-1,1-2*(event.clientY-r.top)/r.height)
    ray.setFromCamera(point,camera)
    return ray.intersectObjects(hits,false).find(i=>i.object.userData.available())?.object as Mesh|undefined
  }
  function paint(){
    for(const key of hits) key.userData.paint(key===pressed?2:key===hover?1:0)
    surface.style.cursor=hover?'pointer':''
  }
  function clear(){hover=pressed=undefined;paint()}
  surface.addEventListener('pointermove',e=>{
    if(!enabled())return
    const next=hit(e)
    if(next!==hover){hover=next;paint()}
  },{signal})
  surface.addEventListener('pointerdown',e=>{
    if(e.button===0 && e.isPrimary && enabled()){startX=e.clientX;startY=e.clientY;pressed=hit(e);paint()}
  },{signal})
  surface.addEventListener('pointerup',e=>{
    if(!pressed || !e.isPrimary)return
    const key=pressed
    clear()
    if(Math.hypot(startX-e.clientX,startY-e.clientY)<8 && hit(e)===key)key.userData.activate()
  },{signal})
  for(const event of ['pointercancel','close','pointerleave'])surface.addEventListener(event,clear,{signal})
  return (parent:Object3D,name:string,at:Point,size:Point,activate:()=>void,
          paint:(state:number)=>void,available=()=>true)=>{
    const key=new Mesh(shape,material)
    key.name=name
    key.position.set(...at)
    key.scale.set(...size)
    key.userData={activate,paint,available}
    hits.push(key)
    parent.add(key)
  }
}

