import { CanvasTexture, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster,
  SRGBColorSpace, Vector2, Vector3, type Group } from 'three'
import { Geometry } from './geometry'
import type { Docking } from './docking'
import { ShowcaseState } from './showcaseState'

export function createConsole(host: HTMLElement,pavilion: Group,docking: Docking,signal: AbortSignal,
    destination: 'technology' | 'experience' | 'open-source' = 'technology') {
  const career=destination==='experience'
  const shipyard=destination==='open-source'
  const readyClass=career?'career-ready':shipyard?'contribution-ready':'skills-ready'
  const reader=host.querySelector<HTMLDialogElement>('#dock-reader')!
  const screen=reader.querySelector<HTMLElement>(career?'#career-console':shipyard?'#contribution-console':'#skill-console')!
  const cards=[...screen.querySelectorAll<HTMLElement>(career?'[data-record]':shipyard?'[data-contribution]':'[data-skill]')]
  const controls=[...screen.querySelectorAll<HTMLButtonElement>('.skill-dials button')]
  const markers=[...screen.querySelectorAll<HTMLButtonElement>('[data-record-index]')]
  if(career||shipyard)screen.querySelector<HTMLElement>('.skill-dials')!.hidden=cards.length<2
  const counter=screen.querySelector('output')!
  const state=new ShowcaseState([])
  const view=new PerspectiveCamera()
  const eye=pavilion.localToWorld(new Vector3(0,3.47,6.45))
  const eyeRotation=pavilion.getWorldQuaternion(new Quaternion())
  const repo=screen.querySelector<HTMLElement>('#repository-name')
  const hardware=new Geometry()
  if(career) {
    hardware.post([-2.91,4.72,-.29],[2.91,4.72,-.29],.064,0xb98542)
    const dates=screen.querySelector('.career-track')!.children
    for(let i=0;i<cards.length;i++){
      const x=(i-(cards.length-1)/2)*Math.min(2.3,5.4/cards.length)
      const width=Math.min(1.81,5.4/cards.length)
      hardware.beveledBox([x,4.72,-.24],[width,.4,.14],0xd3a464)
      const plate=document.createElement('canvas')
      plate.width=512
      plate.height=112
      const face=plate.getContext('2d')!
      face.fillStyle='#dfb67a'
      face.fillRect(0,0,512,112)
      face.fillStyle='#382b23'
      face.font='bold 48px Georgia'
      face.textAlign='center'
      face.textBaseline='middle'
      face.fillText(dates[i].textContent,256,57,470)
      const dateMap=new CanvasTexture(plate)
      dateMap.colorSpace=SRGBColorSpace
      const label=new Mesh(new PlaneGeometry(width-.04,.35),new MeshBasicMaterial({map:dateMap}))
      label.position.set(x,4.72,-.162)
      pavilion.add(label)
      signal.addEventListener('abort',()=>dateMap.dispose(),{once:true})
    }
  }
  for(const side of cards.length>1?[-1,1]:[]) {
    hardware.beveledBox([side*2.48,2.41,-.33],[1.21,.57,.16],0xd49b50)
    hardware.beveledBox([side*2.48,2.41,-.218],[1.13,.5,.12],0x214953)
  }
  pavilion.add(hardware.build(career?'Brass timeline and dates':'Brass category switches',false,.48))
  const nameplate=document.createElement('canvas')
  nameplate.width=1024
  nameplate.height=128
  const ctx=nameplate.getContext('2d')!
  ctx.fillStyle='#173941'
  ctx.fillRect(0,0,1024,128)
  ctx.strokeStyle='#d8ad69'
  ctx.lineWidth=6
  ctx.strokeRect(5,5,1014,118)
  ctx.fillStyle='#fff2d6'
  ctx.font='600 57px Georgia'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(career?'KONKAN PORT AUTHORITY':shipyard?'SHIPWRIGHT WORKSHOP':'KONKAN SURVEY STATION',512,66,938)
  const map=new CanvasTexture(nameplate)
  map.colorSpace=SRGBColorSpace
  const plaque=new Mesh(new PlaneGeometry(3.88,.49),new MeshBasicMaterial({map}))
  plaque.position.set(0,5.06,1.27)
  pavilion.add(plaque)
  signal.addEventListener('abort',()=>map.dispose(),{once:true})
  let index=0
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const dockLink=shipyard?new Mesh(new PlaneGeometry(2.22,.36),new MeshBasicMaterial({color:0x9d6636})):undefined
  let physicalDown=false
  if(dockLink) {
    dockLink.position.set(0,2.06,.765)
    const paint=document.createElement('canvas')
    paint.width=640
    paint.height=104
    const label=paint.getContext('2d')!
    label.fillStyle='#fff0cc'
    label.fillRect(0,0,640,104)
    label.fillStyle='#3f2b20'
    label.font='bold 49px Georgia'
    label.textAlign='center'
    label.textBaseline='middle'
    label.fillText('GitHub pull request ↗',320,53,594)
    dockLink.material.map=new CanvasTexture(paint)
    dockLink.material.map.colorSpace=SRGBColorSpace
    signal.addEventListener('abort',()=>dockLink.material.map?.dispose(),{once:true})
    pavilion.add(dockLink)
    const ray=new Raycaster(), pointer=new Vector2()
    function hit(event:PointerEvent) {
      if(!dockLink?.visible || state.mode!=='active' || docking.destination?.id!==destination || !reader.open ||
        (event.target as Element).closest('#contribution-console, a, button'))return false
      view.updateMatrixWorld()
      pointer.set(event.clientX/reader.clientWidth*2-1,1-event.clientY/reader.clientHeight*2)
      ray.setFromCamera(pointer,view)
      return ray.intersectObject(dockLink,false).length>0
    }
    function clear() {
      physicalDown=false
      dockLink!.material.color.setHex(0xc79c65)
    }
    reader.addEventListener('pointerdown',event=>{
      if(event.isPrimary&&event.button===0&&hit(event)) {
        physicalDown=true
        dockLink.material.color.setHex(0xdf8a44)
      }
    },{signal})
    reader.addEventListener('pointermove',event=>{
      if(!physicalDown)dockLink.material.color.setHex(hit(event)?0xffffff:0xc79c65)
    },{signal})
    reader.addEventListener('pointerup',event=>{
      const valid=physicalDown&&event.isPrimary&&hit(event)
      clear()
      if(valid)cards[index]?.querySelector<HTMLAnchorElement>('[data-pr]')?.click()
    },{signal})
    reader.addEventListener('pointercancel',clear,{signal})
    reader.addEventListener('close',clear,{signal})
  }
  function show(delta=0) {
    if(!cards.length)return
    index=(index+delta+cards.length)%cards.length
    cards.forEach((card,i)=>{card.hidden=i!==index})
    markers.forEach((marker,i)=>marker.setAttribute('aria-pressed',String(i===index)))
    if(repo)repo.textContent=cards[index].dataset.repository ?? ''
    if(dockLink)dockLink.visible=!!cards[index].querySelector('[data-pr]')
    screen.querySelector('.skill-ledger')!.scrollTop=0
    counter.value=(index+1)+' / '+cards.length
    if(delta&&!reducedMotion.matches)cards[index].animate([{opacity:.55},{opacity:1}],{duration:160})
  }
  controls.forEach((button,i)=>{
    button.disabled=cards.length<2
    button.addEventListener('click',()=>show(i===0?-1:1),{signal})
  })
  markers.forEach((marker,i)=>marker.addEventListener('click',()=>show(i-index),{signal}))
  reader.addEventListener('keydown',event=>{
    if(cards.length<2 || !reader.classList.contains(readyClass) || docking.destination?.id!==destination || state.mode!=='active' ||
        event.ctrlKey || event.metaKey || event.altKey)return
    if(event.key==='ArrowLeft'||event.key==='ArrowRight') {
      event.preventDefault()
      if(!event.repeat)show(event.key==='ArrowLeft'?-1:1)
    }
  },{signal})
  show()
  let layout=''
  return (camera:PerspectiveCamera,dt:number,reduced:boolean)=>{
    const open=docking.destination?.id===destination && docking.mode==='reading' && cards.length>0
    if(!open&&!state.progress)return camera
    state.frame(open,dt,reduced)
    const {width,height}=camera.view!
    const size=Math.min(width*.9,height*(shipyard?1.17:1.23))
    const centre=height*(shipyard?.54:.6)
    const key=width+'/'+height+'/'+state.mode
    if(key!==layout) {
      layout=key
      reader.classList.toggle(readyClass,state.mode==='active')
      screen.style.setProperty('--skills-width',size+'px')
      screen.style.setProperty('--skills-centre',centre+'px')
    }
    const t=state.progress
    if(!t)return camera
    const mix=t*t*(3-2*t)
    view.position.copy(camera.position).lerp(eye,mix)
    view.quaternion.copy(camera.quaternion).slerp(eyeRotation,mix)
    view.fov=camera.fov
    view.near=camera.near
    view.far=camera.far
    const focal=size*(6.45+.35)/6.22
    view.zoom=camera.zoom*(1-mix)+mix*2*focal*Math.tan(camera.fov*Math.PI/360)/height
    view.setViewOffset(width,height,camera.view!.offsetX*(1-mix),camera.view!.offsetY*(1-mix)+(height/2-centre)*mix,width,height)
    return view
  }
}
