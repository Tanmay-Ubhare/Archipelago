import { relief } from './relief'
import type { WebGLRenderer } from 'three'
import './chart.css'
import { available, frame, range, project } from './chart'
import { destinations, type Destination } from '../world/world'
import type { Pose } from './simulation'
import type { DockNavigation } from '../../app/navigation'
import { planPassage, distanceOnRoute, sights } from './routes'
import type { Boundaries } from './collisions'

const symbols = {
  home: ['M2 11 12 3 22 11M5 9V21H19V9M10 21V14H14V21', 'About Tanmay · Read profile'],
  projects: ['M3 21H15M8 21V4L21 8H2L8 4M12 8V21M19 8V14Q19 18 16 15', 'Featured work · Browse showcase'],
  technology: ['M3 20H21M5 20V13A7 7 0 0 1 19 13V20M3 13H21M12 13L21 3', 'Technical skills · Browse survey console'],
  experience: ['M4 22H20M6 22V9L12 2L18 9V22M12 11V15H15M8 15A4 4 0 1 0 16 15A4 4 0 1 0 8 15', 'Professional experience'],
  'open-source': ['M2 13H22L17 20H7ZM12 13V3L20 10H12', 'Open source · Read verified contributions'],
  lighthouse: ['M6 21L9 9H15L18 21ZM8 9V5L12 2L16 5V9M2 6H5M19 6H22', 'Contact · Open professional profiles'],
}

export function bindChart(canvas: HTMLCanvasElement, signal: AbortSignal, navigation: DockNavigation,
    pose: Pose, travel: (id: string) => Promise<Destination>, reset: (pose: Pose) => void,
    reduced: MediaQueryList, onMode: () => void, bounds: Boundaries) {
  const host = canvas.parentElement!
  const dialog = document.createElement('dialog')
  dialog.id = 'chart'
  dialog.setAttribute('aria-labelledby','chart-name')
  const docks = destinations.filter(d => available(d.id))
  function label(d: Destination, pin: boolean) {
    if (d.id === 'secret') return ''
    const p = project(d.marker)
    const attrs = pin ? `class="port-pin" tabindex="-1" aria-hidden="true" style="left:${p.left}%;top:${p.top}%"` : ''
    return `<button ${attrs} data-port="${d.id}" aria-pressed="false">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${symbols[d.id][0]}"/></svg>${d.name}</button>`
  }
  dialog.innerHTML = `
    <div class="chart-head"><h2 id="chart-name">The Archipelago</h2><button id="chart-close" autofocus>Close ×</button></div>
    <div class="chart-layout">
      <div class="plot" style="aspect-ratio:${frame.width}/${frame.height*.72}">
        ${docks.map(d => label(d,true)).join('')}
        <svg class="waters player" preserveAspectRatio="none" viewBox="${frame.x} ${frame.z} ${frame.width} ${frame.height}" aria-hidden="true"></svg>
        <div class="windrose" aria-hidden="true">N<br>✦</div>
        <output id="heading"></output>
      </div>
      <div role="group" aria-label="Destinations">
        <div class="chart-head"><strong class="label">Harbours</strong><button id="zoom-out" aria-label="Zoom out">−</button><button id="zoom-in" aria-label="Zoom in">+</button><button id="chart-reset">Reset view</button></div>
        <div class="port-list">${docks.map(d => label(d,false)).join('')}</div>
        <select id="sights" aria-label="Explore landmarks">
          <option value="">Explore landmarks…</option>
          ${sights.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}
        </select>
        <div aria-live="polite" id="destination"></div>
        <div id="passage" hidden><button id="waypoint">Plot Course</button><button id="travel">Travel here</button></div>
        <p id="passage-status" role="status"></p>
      </div>
    </div>`
  const guide = document.createElement('button')
  guide.id = 'guide'
  guide.hidden = true
  guide.innerHTML = '<span aria-hidden="true">↑</span><b></b> ×'
  const arrival = document.createElement('div')
  arrival.id = 'arrival'
  arrival.className = 'sr-only'
  arrival.setAttribute('role','status')
  host.append(dialog, guide, arrival)
  const find = (id: string) => dialog.querySelector<HTMLElement>('#'+id)!
  const travelButton = dialog.querySelector<HTMLButtonElement>('#travel')!
  const plot=dialog.querySelector<HTMLElement>('.plot')!
  const overlay=dialog.querySelector<SVGSVGElement>('.player')!
  const visited=new Set<string>(['home'])
  try { for(const id of sessionStorage.getItem('harbours')?.split(',')??[])if(available(id))visited.add(id) } catch {}
  let zoom=1
  let dirty=true
  const invalidate=()=>{dirty=true}
  dialog.addEventListener('scroll',invalidate,{signal})
  window.addEventListener('resize',invalidate,{signal})
  let draw:ReturnType<typeof relief>|undefined
  function magnify(value:number){
    dirty=true
    zoom=Math.min(1.75,Math.max(1,value))
    overlay.style.transform='scale('+zoom+')'
    for(const item of ports){
      if(!item.classList.contains('port-pin'))continue
      const at=project(available(item.dataset.port!)!.marker)
      item.style.left=(50+(at.left-50)*zoom)+'%'
      item.style.top=(50+(at.top-50)*zoom)+'%'
    }
  }
  const ports = [...dialog.querySelectorAll<HTMLButtonElement>('[data-port]')]
  const actions = dialog.querySelectorAll<HTMLButtonElement>('button:not(#chart-close)')
  type Stop = Destination | typeof sights[number]
  const scenery=dialog.querySelector<HTMLSelectElement>('#sights')!
  scenery.onchange=()=>select(sights.find(s=>s.id===scenery.value))
  let selected: Stop | undefined
  let waypoint: Stop | undefined
  let route: ReturnType<typeof planPassage> = []
  let leg = 0
  let generation = 0
  let timer = 0
  let restore: HTMLElement = canvas
  const arrow = guide.querySelector('span')!
  const caption = guide.querySelector('b')!
  function mode(value: string) {
    host.dataset.chart = value
    onMode()
  }
  function select(d?: Stop) {
    const scenic=d && 'anchor' in d
    scenery.value=scenic?d.id:''
    dirty=true
    selected = d
    mode(d ? 'destination-selected' : 'chart')
    for (const item of ports) item.setAttribute('aria-pressed',String(item.dataset.port === d?.id))
    find('passage').hidden = !d
    travelButton.hidden=!d || !visited.has(d.id)
    const preview=d?planPassage(pose,d.id,bounds):[]
    const ring=scenic?`<circle cx="${d.anchor.x}" cy="${d.anchor.z}" r="11" fill="none" stroke="#ffda85" stroke-width="1.2"/>`:''
    overlay.innerHTML=ring+(preview.length?'<polyline class="course" points="'+[pose,...preview].map(p=>p.x+','+p.z).join(' ')+'"/>':'')
    find('passage-status').textContent = d && !preview.length?'No clear route. Move into open water.':
      d && !scenic && !visited.has(d.id)?'Dock here to unlock return travel.':''
    find('travel').textContent = 'Travel here'
    find('destination').innerHTML = d && d.id !== 'secret'
      ? `<strong>${d.name} · ${Math.round(range(pose,d))} m</strong><br>${d.id==='race'?'Cross the start line heading east. Pass both checkpoints in order each lap. Finish after 60 seconds and at least three laps.':scenic?'Sail to the offshore viewpoint.':symbols[d.id][1]}`
      : 'Select a harbour to plan your passage.'
  }
  function cancelGuide() {
    waypoint = undefined
    guide.hidden = true
    caption.textContent = ''
  }
  function close() {
    generation++
    navigation.chart(false)
  }
  function busy(value: boolean) {
    scenery.disabled=value
    for (const action of actions) action.disabled = value
    find('chart-close').textContent = value ? 'Cancel' : 'Close ×'
    if (value) find('chart-close').focus()
  }
  async function depart() {
    if (!selected || !visited.has(selected.id) || travelButton.disabled || !dialog.open) return
    const token = ++generation
    busy(true)
    mode('travelling')
    find('passage-status').textContent = 'Preparing passage to ' + selected.name + '…'
    try {
      const [dock] = await Promise.all([travel(selected.id),
        new Promise(resolve => setTimeout(resolve, reduced.matches ? 0 : 400))])
      if (token !== generation) return
      reset(dock.spawn)
      cancelGuide()
      mode('arrival')
      arrival.textContent = 'Arrived at ' + dock.name
      clearTimeout(timer)
      timer = window.setTimeout(() => { arrival.textContent = '' }, 2200)
      close()
    } catch {
      if (token !== generation) return
      busy(false)
      mode('destination-selected')
      find('passage-status').textContent = 'Harbour unavailable. Your boat has stayed in place.'
      find('travel').textContent = 'Retry'
      find('chart-close').textContent = 'Cancel'
      find('travel').focus()
    }
  }
  for (const item of ports) item.onclick = () => select(available(item.dataset.port!))
  find('chart-reset').onclick = () => {magnify(1);select()}
  find('zoom-in').onclick=()=>magnify(zoom+.25)
  find('zoom-out').onclick=()=>magnify(zoom-.25)
  find('chart-close').onclick = close
  find('travel').onclick = depart
  find('waypoint').onclick = () => {
    if(!selected)return
    const planned = planPassage(pose,selected.id,bounds)
    if(!planned.length) {
      find('passage-status').textContent = 'Move into open water to join the marked route.'
      return
    }
    waypoint = selected
    route = planned
    leg = 0
    close()
  }
  guide.onclick = () => { cancelGuide(); canvas.focus() }
  dialog.oncancel = e => { e.preventDefault(); e.stopPropagation(); close() }
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyM' || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    if (dialog.open) close()
    else if (document.body.dataset.appMode === 'exploration') navigation.chart(true)
  }, {signal})
  signal.addEventListener('abort', () => {
    generation++
    clearTimeout(timer)
    delete host.dataset.chart
    for (const node of [dialog,guide,arrival]) node.remove()
  }, {once:true})
  return {
    open() {
      if (document.body.dataset.appMode === 'exploration') navigation.chart(true)
    },
    render(renderer:WebGLRenderer){
      if(!dirty)return
      dirty=false
      draw??=relief(signal)
      draw(renderer,plot,pose,selected?.id,zoom)
    },
    visit(id:string){
      if(visited.has(id))return
      visited.add(id)
      try { sessionStorage.setItem('harbours',[...visited].join(',')) } catch {}
    },
    present(open: boolean, current: Pose) {
      if (open) {
        if (dialog.open) return
        arrival.textContent = ''
        restore = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
          ? document.activeElement : canvas
        pose = current
        const deg = pose.yaw * 180 / Math.PI
        magnify(1)
        find('heading').textContent = 'Heading ' + String((Math.round(deg)%360+360)%360).padStart(3,'0') + '°'
        busy(false)
        select(waypoint)
        dialog.showModal()
        dialog.scrollTop = 0
      } else {
        // The browser can dismiss the native dialog before history sync.
        // Finish chart cleanup even if the dialog is already closed.
        if (!dialog.open && !host.dataset.chart) return
        generation++
        if (host.dataset.chart === 'arrival' && !reduced.matches)
          canvas.animate([{opacity:0},{opacity:1}], {duration:420,easing:'ease-out'})
        delete host.dataset.chart
        if (dialog.open) dialog.close()
        if (arrival.textContent || waypoint) canvas.focus({preventScroll:true})
        else restore.focus({preventScroll:true})
      }
    },
    update(current: Pose, bearing: number) {
      if (!waypoint) return
      if (range(current, waypoint) <= waypoint.interactionRadius) return cancelGuide()
      while(leg<route.length-1 && Math.hypot(current.x-route[leg].x,current.z-route[leg].z)<3) leg++
      const distance=distanceOnRoute(current,route,leg)
      const text = waypoint.name + ' · ' + Math.round(distance) + ' m'
      if (caption.textContent !== text) {
        caption.textContent = text
        guide.setAttribute('aria-label','Cancel waypoint to ' + text)
        guide.hidden = false
      }
      arrow.style.transform = `rotate(${Math.atan2(route[leg].x-current.x,current.z-route[leg].z)-bearing}rad)`
    },
  }
}
