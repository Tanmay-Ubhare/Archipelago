import { physicalKeys } from './physicalKeys'
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Group, type Camera, type Scene } from 'three'
import { Geometry } from './geometry'
import type { Pose } from './simulation'
import { lighthouseFrame } from './world'
import { coastWind } from './coastWind'
import { limits } from './collisions'

const timber=0x814c31, brass=0xc79954, iron=0x2b4449
export function harbourSignals(scene:Scene,host:HTMLElement,signal:AbortSignal,camera:Camera,canvas:HTMLCanvasElement) {
  const base=new Geometry()
  const bell=new Geometry()
  base.beveledBox([-11.16,6,0],[.16,.66,3.68],timber)
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,b=a+Math.PI/10
    const bands=[[.086,0],[.14,-.09],[.155,-.32],[.252,-.49],[.267,-.52]]
    for(let j=0;j<bands.length-1;j++){
      const p=(angle:number,k:number):[number,number,number]=>[
        Math.cos(angle)*bands[k][0],bands[k][1],Math.sin(angle)*bands[k][0],
      ]
      bell.face(j===3?0xe3b366:brass,p(a,j),p(b,j),p(b,j+1),p(a,j+1))
    }
  }
  bell.post([0,-.23,0],[0,-.585,0],.026,iron)
  bell.rock([0,-.55,0],[.059,.063,.059],iron)
  const swing=bell.build('Harbour bell',true)
  swing.position.set(-11.62,5.21,0)
  swing.scale.setScalar(1.35)
  const title=document.createElement('canvas')
  title.width=768;title.height=120
  const ctx=title.getContext('2d')!
  ctx.fillStyle='#164549';ctx.fillRect(0,0,768,120)
  ctx.fillStyle='#ffe5ac';ctx.font='bold 76px Georgia';ctx.textAlign='center'
  ctx.fillText('HOME HARBOUR',384,86,725)
  const map=new CanvasTexture(title)
  map.colorSpace=SRGBColorSpace
  const plaque=new Mesh(new PlaneGeometry(3.55,.56),new MeshBasicMaterial({map}))
  plaque.rotation.y=Math.PI/2
  plaque.position.set(-11.07,6,0)
  scene.add(plaque)
  signal.addEventListener('abort',()=>map.dispose(),{once:true})

  const station=new Group()
  lighthouseFrame.mount(station)
  const mast=new Geometry()
  mast.post([-57.58,1.35,43.3],[-57.58,4.49,43.3],.073,iron)
  const flagAnchor=lighthouseFrame.point(-57.58,43.3)
  const banner=new Geometry()
  banner.face(0xd1873b,[0,0,0],[0,0,1.02],[0,-.64,1.02],[0,-.64,0])
  banner.face(0xffe7bd,[-.01,-.16,.14],[-.01,-.16,.87],[-.01,-.5,.14])
  const flag=banner.build('Hoistable coastal signal',false)
  const rope=new Geometry()
  rope.post([-57.52,1.4,43.3],[-57.52,4.4,43.3],.018,brass)
  station.add(mast.build('Signal mast',true),flag,rope.build('Signal halyard',false))
  flag.position.set(-57.58,2.34,43.3)
  scene.add(base.build('Harbour signal posts',true),swing,station)

  const button=document.createElement('button')
  button.id='harbour-signal'
  button.hidden=true
  button.setAttribute('aria-keyshortcuts','F')
  const notice=document.createElement('div')
  notice.id='harbour-notice'
  notice.setAttribute('role','status')
  host.append(button,notice)
  let offered: 'bell'|'flag'|undefined
  let counter=0, hoisted=false, feedback=0
  const keys=physicalKeys(canvas,camera,()=>offered==='bell' && document.body.dataset.appMode==='exploration',signal)
  const intro=host.querySelector<HTMLButtonElement>('#dock-action')!
  keys(scene,'Read introduction',[-11.4,4.995,6.3],[.26,.96,5.65],()=>intro.click(),
    state=>plaque.material.color.setHex(state?0xffcf76:0xffffff),()=>!intro.hidden)
  keys(scene,'Ring harbour bell',[-11.62,4.79,0],[.9,1.1,.98],()=>button.click(),
    state=>{swing.position.y=5.21-state*.05})
  let audio:AudioContext|undefined
  signal.addEventListener('abort',()=>void audio?.close(),{once:true})
  function use() {
    if(!offered || document.body.dataset.appMode!=='exploration')return
    canvas.focus({preventScroll:true})
    if(offered==='bell'){
      counter=1.75
      if(window.AudioContext && host.dataset.sound!=='off'){
        audio??=new AudioContext()
        const now=audio.currentTime
        for(const hz of [786,1578,2180]){
          const tone=audio.createOscillator(), gain=audio.createGain()
          tone.frequency.value=hz
          gain.gain.setValueAtTime(.037,now)
          gain.gain.exponentialRampToValueAtTime(.0001,now+1.1)
          tone.connect(gain).connect(audio.destination)
          tone.start();tone.stop(now+1.15)
        }
      }
    }
    else hoisted=!hoisted
    feedback=2.35
    notice.textContent=offered==='bell'?'Harbour bell rung':hoisted?'Signal flag raised':'Signal flag lowered'
  }
  button.addEventListener('click',use,{signal})
  window.addEventListener('keydown',event=>{
    if(event.code!=='KeyF'||event.repeat||event.altKey||event.ctrlKey||event.metaKey)return
    use()
  },{signal})
  signal.addEventListener('abort',()=>{button.remove();notice.remove()},{once:true})

  return (pose:Pose,time:number,dt:number,reduced:boolean,exploring:boolean)=>{
    const next=!exploring?undefined:Math.hypot(pose.x,pose.z)<9?'bell':
      Math.hypot(pose.x-flagAnchor.x,pose.z-flagAnchor.z)<9.5?'flag':undefined
    if(next!==offered){
      offered=next
      button.hidden=!next
      button.title=next==='bell'?'Ring harbour bell · F':next==='flag'?'Toggle signal flag · F':''
      button.setAttribute('aria-label',button.title)
      button.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="'+
        (next==='bell'?'M5 17h14l-2-4V9a5 5 0 0 0-10 0v4ZM10 20q2 3 4 0M12 4V2':'M5 22V3l15 5-15 5')+'"/></svg>'
    }
    counter=Math.max(0,counter-dt)
    swing.rotation.x=reduced?0:Math.sin(counter*24)*counter*.28
    const target=hoisted?4.38:2.34
    flag.position.y+=(target-flag.position.y)*(reduced?1:1-Math.exp(-dt*5))
    const downwind=Math.atan2(coastWind.x,coastWind.z)-lighthouseFrame.yaw
    flag.rotation.y=downwind+(reduced?0:Math.sin(time*2.1)*.13)
    feedback=Math.max(0,feedback-dt)
    if(!exploring)feedback=0
    if(!feedback) {
      const edge=Math.min(pose.x-limits[0],limits[2]-pose.x,pose.z-limits[1],limits[3]-pose.z)
      const message=exploring&&edge<7?'Edge of charted waters · Turn toward the coast':''
      if(notice.textContent!==message)notice.textContent=message
    }
  }
}
