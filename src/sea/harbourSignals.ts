import { Group, type Scene } from 'three'
import { Geometry } from './geometry'
import type { Pose } from './simulation'
import { buoyStations } from './routes'
import { sign } from './markers'
import { world } from './world'
import { limits } from './collisions'

const timber=0x814c31, brass=0xc79954, iron=0x2b4449
export function harbourSignals(scene:Scene,host:HTMLElement,signal:AbortSignal) {
  const base=new Geometry()
  const bell=new Geometry()
  base.post([-5.82,1.1,-2.6],[-5.82,3.1,-2.6],.13,timber)
  base.post([-5.82,3.08,-2.6],[-5.82,3.08,-1.84],.08,iron)
  base.post([-5.82,2.6,-2.6],[-5.82,3.07,-1.89],.052,iron)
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
  swing.position.set(-5.82,3.07,-1.9)

  base.post([-57.58,1.35,43.3],[-57.58,4.49,43.3],.073,iron)
  const banner=new Geometry()
  banner.face(0xd1873b,[0,0,0],[0,0,1.02],[0,-.64,1.02],[0,-.64,0])
  banner.face(0xffe7bd,[-.01,-.16,.14],[-.01,-.16,.87],[-.01,-.5,.14])
  const flag=banner.build('Hoistable coastal signal',false)
  const rope=new Geometry()
  rope.post([-57.52,1.4,43.3],[-57.52,4.4,43.3],.018,brass)
  scene.add(base.build('Harbour signal posts',true),swing,flag,rope.build('Signal halyard',false))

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
  function use() {
    if(!offered || document.body.dataset.appMode!=='exploration')return
    if(offered==='bell')counter=1.75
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

  // Lettering is rasterised just once on the first nearby pass and then cached.
  const markers=buoyStations.filter(station=>station.port&&station.id!=='projects'&&world[station.id].enabled)
    .map(station=>({station,sprite:undefined as ReturnType<typeof sign>|undefined}))
  return (pose:Pose,time:number,dt:number,reduced:boolean,exploring:boolean)=>{
    const next=!exploring?undefined:Math.hypot(pose.x+5.82,pose.z+1.9)<8?'bell':
      Math.hypot(pose.x+57.58,pose.z-43.3)<9.5?'flag':undefined
    if(next!==offered){
      offered=next
      button.hidden=!next
      button.textContent=next==='bell'?'Ring harbour bell · F':next==='flag'?'Toggle signal flag · F':''
    }
    counter=Math.max(0,counter-dt)
    swing.rotation.z=reduced?0:Math.sin(counter*24)*counter*.28
    const target=hoisted?4.38:2.34
    if(!flag.position.x)flag.position.set(-57.58,target,43.3)
    flag.position.y+=(target-flag.position.y)*(reduced?1:1-Math.exp(-dt*5))
    flag.rotation.y=reduced?.44:.44+Math.sin(time*2.1)*.13
    feedback=Math.max(0,feedback-dt)
    if(!feedback) {
      const edge=Math.min(pose.x-limits[0],limits[2]-pose.x,pose.z-limits[1],limits[3]-pose.z)
      const message=exploring&&edge<7?'Edge of charted waters · Turn toward the coast':''
      if(notice.textContent!==message)notice.textContent=message
    }
    for(const marker of markers){
      const {x,z,id}=marker.station
      const range=Math.hypot(pose.x-x,pose.z-z)
      const visible=exploring&&range<28
      if(visible&&!marker.sprite){
        marker.sprite=sign(world[id].name,signal,'#174b50',false)
        marker.sprite.position.set(x,1.61,z)
        marker.sprite.scale.set(5.2,1.47,1)
        scene.add(marker.sprite)
      }
      if(marker.sprite)marker.sprite.visible=visible
    }
  }
}
