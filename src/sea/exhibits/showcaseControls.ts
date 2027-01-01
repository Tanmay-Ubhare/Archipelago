import {
  BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Raycaster, Vector2, type PerspectiveCamera, type Object3D,
} from 'three'
import { display } from '../locations/projectPort'

export type Rect = [x:number,y:number,width:number,height:number]

// Design coordinates start at the top left of the 12 m panel, 100 units per metre.
// Align each front face to the same projection even for the raised console keys.
export function place(object: Group | Mesh, [x,y,w,h]:Rect, depth:number, thickness:number) {
  // Fold the lower console forward on portrait screens to clear the deck.
  if (y+h>676) depth+=5.8
  // Extend the side boards in front of the lanterns in narrow landscape views.
  if (x<0 || x+w>1200) depth+=1.55
  const k = (11-depth)/1100
  object.position.set(display.x+(x+w/2-600)*k, display.y+(320-y-h/2)*k, display.z+depth-thickness/2)
  object.scale.set(w*k,h*k,thickness)
}

export function align(element:HTMLElement, [x,y,w,h]:Rect) {
  element.classList.add('instrument')
  const size = (v:number)=>'calc(var(--board) * '+v/1200+')'
  Object.assign(element.style,{
    left:'calc(var(--left) + '+size(x)+')',top:'calc(var(--top) + '+size(y)+')',
    width:size(w),height:size(h),
  })
}

export function instruments(scene:Object3D, reader:HTMLDialogElement, lens:PerspectiveCamera,
    enabled:()=>boolean, signal:AbortSignal) {
  const box=new BoxGeometry()
  const disc=new CylinderGeometry(.5,.5,1,32).rotateX(Math.PI/2)
  const brass=new MeshStandardMaterial({color:0xdfab59,metalness:.3,roughness:.48})
  const timber=new MeshStandardMaterial({color:0x784129,roughness:.8})
  const shadow=new MeshStandardMaterial({color:0x17383d})
  const hits:Mesh[]=[]
  const keys=new Map<HTMLElement,ReturnType<typeof makeKey>>()
  const slabs:Mesh[]=[]
  let count=0
  function slab(bounds:Rect,material=timber,z=.04) {
    const mesh=slabs[count++] ?? new Mesh(box,material)
    if (!mesh.parent) { scene.add(mesh); slabs.push(mesh) }
    mesh.material=material
    mesh.visible=true
    place(mesh,bounds,z,.055)
    mesh.receiveShadow=true
  }
  function panel([x,y,w,h]:Rect) {
    slab([x-7,y-7,w+14,h+14],timber)
    slab([x-3,y-3,w+6,h+6],brass,.074)
    slab([x,y,w,h],shadow,.09)
  }
  function makeKey(el:HTMLElement,round:boolean) {
    const group=new Group()
    const shape=round?disc:box
    const rim=new Mesh(shape,brass)
    const face=new Mesh(shape,new MeshBasicMaterial({toneMapped:false}))
    face.scale.set(.94,round ? .94 : .88,.68)
    face.position.z=.53
    group.add(rim,face)
    const target=new Mesh(box,new MeshBasicMaterial({visible:false}))
    target.name='Project key '+(el.getAttribute('aria-label') || el.id || el.textContent)
    target.userData.control=el
    scene.add(group,target)
    return {group,face,target,base:0}
  }
  let hover:HTMLElement|undefined, down:HTMLElement|undefined
  function feedback() {
    for (const [el,key] of keys) {
      const selected=el.getAttribute('aria-current')==='true'
      key.face.material.color.setHex(down===el ? 0xffb94d : hover===el ? 0x227577 :
        el.matches('#selector button') ? 0xbc4c1c :
        selected ? 0xffbe55 : el.id==='dock-close'?0xa64226:0x10424b)
      key.group.position.z=key.base-(el===down ? .042 : 0)
    }
  }
  function key(el:HTMLElement,bounds:Rect,round=false) {
    let parts=keys.get(el)
    if (!parts) {
      parts=makeKey(el,round)
      keys.set(el,parts)
    }
    const {group,target}=parts
    group.visible=true
    const [x,y,w,h]=bounds
    const d=Math.min(w,h)*.52
    place(group,round ? [x+(w-d)/2,y+(h-d)/2,d,d] : [x+2,y+2,w-4,h-4],.18,.105)
    parts.base=group.position.z
    place(target,bounds,.22,.005)
    target.updateMatrixWorld()
    hits.push(target)
    align(el,bounds)
  }
  const ray=new Raycaster(), point=new Vector2()
  function hit(event:MouseEvent):HTMLElement|undefined {
    if (!enabled() || !reader.open || document.querySelector('.study[open]')) return
    point.set(event.clientX/reader.clientWidth*2-1,1-event.clientY/reader.clientHeight*2)
    ray.setFromCamera(point,lens)
    return ray.intersectObjects(hits,false)[0]?.object.userData.control
  }
  function clear() {
    hover=down=undefined
    reader.style.cursor=''
    feedback()
  }
  reader.addEventListener('pointermove',event=>{
    if (!enabled() || event.pointerType==='touch') return
    const el=hit(event)
    if (el!==hover) {
      hover=el
      reader.style.cursor=el?'pointer':''
      feedback()
    }
  },{signal})
  reader.addEventListener('pointerdown',event=>{
    if (!enabled() || !event.isPrimary || event.button!==0) return
    down=hit(event)
    feedback()
  },{signal})
  reader.addEventListener('pointerup',event=>{
    if (!down || !event.isPrimary) return
    const el=hit(event)
    const accepted=el===down
    clear()
    // Keep trusted native clicks on the aligned HTML links, including modifier keys.
    if (el && accepted && !el.contains(event.target as Node)) el.click()
  },{signal})
  reader.addEventListener('click',event=>{
    if (!event.detail || !reader.classList.contains('showcase')) return
    const target=(event.target as Element).closest<HTMLElement>('a,button')
    if (target && keys.has(target) && hit(event)!==target) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  },{capture:true,signal})
  for(const event of ['pointercancel','pointerleave','close']) reader.addEventListener(event,clear,{signal})
  return {
    panel, key, clear,
    reset(){
      count=0
      hits.length=0
      for(const mesh of slabs) mesh.visible=false
      for(const parts of keys.values()) parts.group.visible=false
      clear()
    },
    console(bounds:Rect){slab(bounds,timber,.105)},
    feedback,
  }
}
