import { astrolabe } from './astrolabe'
import { physicalKeys } from '../navigation/physicalKeys'
import { CanvasTexture, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion,
  SRGBColorSpace, Vector3, type Group } from 'three'
import { Geometry } from '../terrain/geometry'
import type { Docking } from '../navigation/docking'
import { ShowcaseState } from './showcaseState'
import { world } from '../world/world'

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
  const page=screen.closest<HTMLElement>('[data-page]')!
  const state=new ShowcaseState([])
  const view=new PerspectiveCamera()
  const frame=world[destination].camera!
  const eye=pavilion.localToWorld(new Vector3(...frame.eye))
  const target=pavilion.localToWorld(new Vector3(...frame.target))
  const eyeRotation=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye,target,view.up))
  const repo=screen.querySelector<HTMLElement>('#repository-name')
  const hardware=new Geometry()
  if(career||shipyard){
    // Articulated task lamp set back from the paper and the lever.
    const stem=career?-3.23:3.2
    const shade=stem*.88
    hardware.post([stem,2.13,.03],[stem,4.66,-.2],.054,0xb47436)
    hardware.post([stem,4.66,-.2],[shade,4.96,.61],.057,0xd69f45)
    hardware.rock([stem,4.66,-.2],[.114,.115,.114],0xffc460)
    hardware.rock([shade,4.91,.61],[.345,.23,.27],career?0x246a51:0xbb7430)
    hardware.post([shade,4.78,.61],[shade,4.85,.61],.37,0xd49439)
    hardware.post([shade,4.76,.61],[shade,4.79,.61],.3,0xffdb84)
    for(const side of [-1,1]){
      hardware.beveledBox([side*2.92,3.5,-.11],[.09,2.8,.1],0xc98738)
      for(const y of [2.21,4.8])hardware.rock([side*2.92,y,-.04],[.073,.074,.062],0xffd06b)
    }
  }
  if(shipyard){
    // Chalk hull lines on the real workbench remain visible from the basin.
    for(let j=0;j<4;j++)for(let i=0;i<16;i++){
      const chalk=(u:number):[number,number,number]=>{
        const y=2.9+j*.31+.66*u**4
        return [u*(1.78+j*.2),y,.073-(y-3.48)*.193]
      }
      hardware.post(chalk(i/8-1),chalk((i+1)/8-1),.018,0xc1e1de)
    }
    for(let j=-3;j<=3;j++)hardware.post([j*.53,2.92,.18],[j*.66,4.34,-.09],.024,0xf2cd86)
  }
  if(career){
    // Bound leather and two ivory leaves on the approach, under the live type.
    for(const side of [-1,1]){
      hardware.beveledBox([side*1.34,3.44,-.245],[2.7,2.19,.14],0x663c29,[0,side*.053,0])
      hardware.beveledBox([side*1.3,3.44,-.15],[2.55,2.03,.099],0xf3d59a,[0,side*.053,0])
      for(let j=0;j<6;j++)hardware.box([side*1.31,4-j*.224,-.08],[j%3?1.87:1.5,.039,.023],0x916445,[0,side*.053,0])
    }
    hardware.box([.1,2.39,-.044],[.17,.58,.04],0xaa3822)
  }
  if(career && cards.length>1) {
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
  for(const side of (career||shipyard) && cards.length>1?[-1,1]:[]) {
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
  ctx.fillText(career?'PORT AUTHORITY':shipyard?'SHIPWRIGHT WORKSHOP':'TECHNICAL SKILLS',512,66,938)
  const map=new CanvasTexture(nameplate)
  map.colorSpace=SRGBColorSpace
  const plaque=new Mesh(new PlaneGeometry(3.88,.49),new MeshBasicMaterial({map}))
  plaque.position.set(0,5.06,1.27)
  if(!career && !shipyard)plaque.position.set(1.51,4.81,-.14)
  if(!career && !shipyard)plaque.scale.setScalar(.69)
  pavilion.add(plaque)
  signal.addEventListener('abort',()=>map.dispose(),{once:true})
  let index=0
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const dockLink=shipyard?new Mesh(new PlaneGeometry(2.22,.36),new MeshBasicMaterial({color:0x9d6636})):undefined
  const keys=physicalKeys(reader,view,()=>state.mode==='active' && reader.open &&
    docking.destination?.id===destination && !document.querySelector('.study[open]'),signal)
  let bellFrame:((dt:number)=>void)|undefined
  const leaf=career && cards.length>1 ? new Mesh(new PlaneGeometry(2.9,2.49,22,1),
    new MeshBasicMaterial({color:0xffefcf,side:2})) : undefined
  let turn=0
  if(leaf){
    leaf.position.set(0,3.41,.36)
    leaf.visible=false
    pavilion.add(leaf)
  }
  if(career){
    const bell=new Geometry()
    bell.post([0,0,0],[0,.075,0],.32,0x57311c)
    bell.rock([0,.13,0],[.27,.23,.27],0xf2af4b)
    bell.post([0,.29,0],[0,.43,0],.052,0xa47036)
    bell.post([0,.41,0],[0,.46,0],.097,0xfed784)
    const cap=bell.build('Clerk’s bell',true,.36)
    cap.position.set(2.94,2.12,.49)
    pavilion.add(cap)
    const ring=document.createElement('button')
    ring.textContent='Ring desk bell'
    ring.className='desk-bell'
    screen.append(ring)
    let strike=0
    ring.addEventListener('click',()=>{
      strike=.7
      ring.textContent='Bell rung'
    },{signal})
    keys(pavilion,'Clerk’s bell',[2.94,2.35,.49],[.74,.72,.73],()=>ring.click(),
      v=>{cap.position.y=2.12-v*.046})
    bellFrame=(dt:number)=>{
      if(!strike)return
      strike=Math.max(0,strike-dt)
      cap.rotation.z=reducedMotion.matches?0:Math.sin(36*strike)*strike*.44
      if(!strike)ring.textContent='Ring desk bell'
    }
  }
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
    const lever=new Geometry()
    lever.post([0,0,0],[0,.58,.04],.063,0xc89b52)
    lever.rock([0,.61,.04],[.145,.17,.145],0xdc5826)
    const arm=lever.build('Pull request lever',true)
    arm.position.set(1.46,1.76,.84)
    pavilion.add(arm)
    dockLink.name='View pull request'
    keys(pavilion,'Pull request lever',[.26,2.25,.86],[3,.76,.25],
      ()=>cards[index]?.querySelector<HTMLAnchorElement>('[data-pr]')?.click(),value=>{
        arm.rotation.x=value*.26
        dockLink.position.z=.765-value*.031
        dockLink.material.color.setHex(value?0xffba66:0xffffff)
      },()=>dockLink.visible)
  }
  function show(delta=0) {
    if(!cards.length)return
    if(leaf && delta && !reducedMotion.matches){turn=Math.sign(delta);leaf.visible=true;screen.classList.add('turning')}
    index=(index+delta+cards.length)%cards.length
    cards.forEach((card,i)=>{card.hidden=i!==index})
    markers.forEach((marker,i)=>marker.setAttribute('aria-pressed',String(i===index)))
    if(repo)repo.textContent=cards[index].dataset.repository ?? ''
    if(dockLink){
      dockLink.visible=!!cards[index].querySelector('[data-pr]')
      pavilion.getObjectByName('Pull request lever')!.visible=dockLink.visible
    }
    screen.querySelector('.skill-ledger')!.scrollTop=0
    counter.value=(index+1)+' / '+cards.length
    if(delta && reducedMotion.matches && career)cards[index].animate([{opacity:.8},{opacity:1}],{duration:90})
    if(delta && !reducedMotion.matches){
      cards[index].animate([{opacity:0,transform:'translateX('+Math.sign(delta)*12+'%)'},{opacity:1,transform:'none'}],{duration:230})
    }
    if(shipyard && !reducedMotion.matches)cards[index].querySelector('[data-status=merged]')?.animate(
      [{opacity:0,scale:1.7},{opacity:1,scale:1}],{delay:235,duration:155,fill:'backwards'})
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
  signal.addEventListener('abort',()=>screen.querySelector('.desk-bell')?.remove(),{once:true})
  const dial=destination==='technology'?astrolabe(pavilion,screen,cards,keys,i=>show(i-index),signal):undefined
  show()
  let layout=''
  return (camera:PerspectiveCamera,dt:number,reduced:boolean)=>{
    const open=docking.destination?.id===destination && docking.mode==='reading' && cards.length>0
    if(!open&&!state.progress)return camera
    state.frame(open,dt,reduced)
    if(career)pavilion.visible=state.progress>0
    const transfer=state.passage(host,page)
    bellFrame?.(dt)
    if(leaf && turn){
      turn=Math.sign(turn)*Math.max(0,Math.abs(turn)-dt*2.5)
      const pos=leaf.geometry.attributes.position
      for(let i=0;i<pos.count;i++){
        const u=(i%23)/22,angle=Math.PI*(1-Math.abs(turn))*(1-.28*u*Math.abs(turn))
        pos.setX(i,Math.sign(turn)*u*2.9*Math.cos(angle))
        pos.setZ(i,u*1.65*Math.sin(angle))
      }
      pos.needsUpdate=true
      if(!turn){leaf.visible=false;screen.classList.remove('turning')}
    }
    if(dial){
      if(state.progress<.5)pavilion.userData.park()
      else dial(index,dt,reduced || state.progress<.72)
    }
    const {width,height}=camera.view!
    const size=Math.min(width*.9,height*(dial ? 1.04 : shipyard ? 1.17 : 1.23))
    const portrait=width<561 && height>width
    const centre=height*(dial ? (portrait ? .44 : .665) : shipyard ? .54 : .56)
    const key=width+'/'+height+'/'+state.mode
    if(key!==layout) {
      layout=key
      if(shipyard && state.mode==='active')show()
      reader.classList.toggle(readyClass,state.mode==='active')
      screen.style.setProperty('--skills-width',size+'px')
      screen.style.setProperty('--skills-centre',centre+'px')
    }
    const t=state.progress
    if(!t)return camera
    const mix=transfer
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
