import { courseScale, centre, modelPoint, gates, lapLength, nearestLane, raceCircuit, type RacePoint } from './raceCourse.ts'

const duration=60,minimumLaps=3
function format(seconds:number){
  const tenths=Math.round(seconds*10)
  return Math.floor(tenths/600)+':'+((tenths%600)/10).toFixed(1).padStart(4,'0')
}

// Fixed-step timing uses the voyage clock. Pauses and chart travel never earn race time.
export class EnduranceRace {
  private previous?:RacePoint
  private lastDistance=0
  private lapStart=0
  private start=0
  private progress=0
  private backwards=0
  private record=Infinity
  private finishedAt=0
  private near=false
  private running=false
  private next=0
  private laps=0
  private fastest=Infinity
  private now=0

  private clear(){
    this.running=false
    this.finishedAt=0
    this.progress=this.backwards=this.next=this.laps=0
    this.fastest=Infinity
  }

  step(pose:RacePoint,time:number,dt:number){
    this.now=time
    const {x,z}=pose
    const local=modelPoint(pose)
    if(!dt||local.x< -173||local.x> -92||local.z< -105||local.z> -16){
      if(this.near||!dt)this.clear()
      this.previous=undefined
      this.near=false
      return
    }
    const lane=nearestLane(x,z)
    if(lane.gap>7.25*courseScale){
      this.clear()
      this.near=false
      this.previous=undefined
      return
    }
    this.near=true
    const prev=this.previous
    this.previous={x,z}
    let step=lane.metres-this.lastDistance
    this.lastDistance=lane.metres
    if(!prev)return
    if(step>lapLength/2)step-=lapLength
    if(step< -lapLength/2)step+=lapLength
    this.backwards=Math.min(6,Math.max(0,this.backwards-step))
    if(this.running)this.progress+=step

    const gate=gates[this.next]
    if((prev.x-gate.x)*gate.dir>=0||(x-gate.x)*gate.dir<0||Math.abs(z-gate.z)>6.15*courseScale)return
    if(this.next!==0){
      this.next=(this.next+1)%gates.length
      return
    }
    const crossed=time-dt*(x-gate.x)/(x-prev.x)
    if(!this.running){
      this.clear()
      this.start=this.lapStart=crossed
      this.running=true
    }else{
      // A reverse loop or rocking across the stripe cannot add a lap.
      if(this.progress<lapLength-2)return
      this.fastest=Math.min(this.fastest,crossed-this.lapStart)
      this.lapStart=crossed
      this.laps++
      if(crossed-this.start>=duration&&this.laps>=minimumLaps){
        this.record=Math.min(this.record,this.fastest)
        this.finishedAt=crossed
        this.running=false
        return
      }
    }
    this.next=1
    this.progress=0
    this.backwards=0
  }

  display(){
    if(!this.near)return
    if(this.finishedAt)return {title:'Finished · '+this.laps+' laps · '+format(this.finishedAt-this.start),
      detail:'Fastest '+format(this.fastest)+' · Session best '+format(this.record),target:0}
    const left=Math.max(0,duration-(this.now-this.start))
    const title=this.running?'Lap '+(this.laps+1)+' · '+(left?Math.ceil(left)+' s left':this.laps+1>=minimumLaps?'Final lap':'3 laps minimum'):'60 s endurance · 3 laps minimum'
    let detail=this.next?'Checkpoint '+this.next+' of 2':this.running?'Cross the finish line':'Follow arrows to start'
    if(this.backwards>3)detail='Wrong way · Turn around'
    else if(this.running&&Number.isFinite(this.fastest))detail+=' · Best '+format(this.fastest)
    return {title,detail,target:this.next}
  }
}

export function racePanel(host:HTMLElement,signal:AbortSignal){
  const race=new EnduranceRace()
  const panel=document.createElement('div')
  panel.className='race-panel'
  panel.hidden=true
  const mapX=(x:number)=>(x-centre.x)/courseScale
  const mapZ=(z:number)=>(z-centre.z)/courseScale
  const track=raceCircuit.map(p=>mapX(p.x)+','+mapZ(p.z)).join(' ')
  panel.innerHTML='<svg viewBox="-43 -38 86 76" aria-hidden="true"><polyline points="'+track+'" fill="none" stroke="#9cbab6" stroke-width="4" stroke-linejoin="round"/><circle r="5" fill="#ffc759"/><path d="M0 -6 L4 4 L0 2 L-4 4 Z" fill="white" stroke="#153344" stroke-width="1.2"/></svg><div><strong></strong><span aria-live="polite"></span></div>'
  const title=panel.querySelector('strong')!,detail=panel.querySelector('span')!
  const target=panel.querySelector('circle')!,boat=panel.querySelector('path')!
  host.append(panel)
  signal.addEventListener('abort',()=>panel.remove(),{once:true})
  function move(node:SVGCircleElement,p:RacePoint){
    node.setAttribute('cx',String(mapX(p.x)))
    node.setAttribute('cy',String(mapZ(p.z)))
  }
  return {race,draw(pose:RacePoint & {yaw:number}){
    const state=race.display()
    panel.hidden=!state
    if(!state)return
    if(title.textContent!==state.title)title.textContent=state.title
    if(detail.textContent!==state.detail)detail.textContent=state.detail
    move(target,gates[state.target])
    boat.setAttribute('transform','translate('+mapX(pose.x)+' '+mapZ(pose.z)+') rotate('+(pose.yaw*180/Math.PI)+')')
  }}
}
