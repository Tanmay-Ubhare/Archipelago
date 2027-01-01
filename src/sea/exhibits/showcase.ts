import {
  CanvasTexture, Group, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion,
  SRGBColorSpace, Vector3, type Scene, type Texture,
} from 'three'
import { world } from '../world/world'
import { align, instruments, place, type Rect } from './showcaseControls'
import { slideScreen } from './showcaseMedia'
import { ShowcaseState, type Selection } from './showcaseState'
import { display } from '../locations/projectPort'
import type { Docking } from '../navigation/docking'

const ivory = '#fff5d9', gold = '#f7b858', ink = '#102f38'
const pad = (n: number) => String(n).padStart(2,'0')

// Painted project emblems for records with no cleared photography. No simulated UI.
function emblem(c: CanvasRenderingContext2D, slug: string) {
  c.save()
  c.translate(564,630)
  c.lineWidth = 3
  c.strokeStyle = '#609b91'
  for (const radius of [240,265]) {
    c.beginPath()
    c.arc(0,0,radius,0,Math.PI*2)
    c.stroke()
  }
  for (let i=0;i<60;i++) {
    c.fillStyle = i%5 ? '#609b91' : gold
    c.fillRect(-2,-262,4,i%5 ? 9 : 19)
    c.rotate(Math.PI/30)
  }
  function slab(x:number,y:number,w:number,h:number,r:number,color:string) {
    c.fillStyle=color
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    c.fill()
  }
  if (slug === 'ai-chatbot') {
    for (const [x,y,s,color] of [[-77,-60,1,ivory],[76,63,-1,'#f77e42']] as const) {
      c.save()
      c.translate(x,y)
      c.scale(s,1)
      c.rotate(-.09)
      slab(-135,-90,270,164,44,ink)
      slab(-135,-102,270,164,44,color)
      c.beginPath()
      c.moveTo(-89,58)
      c.lineTo(-100,110)
      c.lineTo(-25,56)
      c.fill()
      for (const u of [-55,0,55]) slab(u-15,-35,30,30,15,ink)
      c.restore()
    }
  } else if (slug === 'advocate-diary') {
    c.rotate(-.16)
    slab(-139,-157,278,345,21,ink)
    slab(-136,-170,278,340,18,'#cd5932')
    slab(-112,-170,13,340,2,gold)
    slab(-87,-148,205,293,8,ivory)
    slab(46,90,34,104,1,'#ffac41')
    c.strokeStyle=ink
    c.lineWidth=9
    c.beginPath()
    c.moveTo(16,-81); c.lineTo(16,75)
    c.moveTo(-32,75); c.lineTo(65,75)
    c.moveTo(-60,-54); c.lineTo(92,-54)
    c.stroke()
    for(const x of [-42,74]){
      c.beginPath()
      c.moveTo(x,-54); c.lineTo(x-31,14); c.lineTo(x+31,14); c.closePath()
      c.lineWidth=5
      c.stroke()
      c.beginPath()
      c.arc(x,14,34,0,Math.PI)
      c.fillStyle=ink
      c.fill()
    }
  } else {
    c.fillStyle=ivory
    c.font='bold 170px system-ui'
    c.fillText('</>',0,46)
  }
  c.restore()
}

function painting(width:number,height:number,signal:AbortSignal) {
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  signal.addEventListener('abort',()=>texture.dispose(),{once:true})
  const c=canvas.getContext('2d')!
  c.textAlign='center'
  c.textBaseline='middle'
  return {c,texture}
}

export function createShowcase(host:HTMLElement,scene:Scene,docking:Docking,signal:AbortSignal) {
  const reader=host.querySelector<HTMLDialogElement>('#dock-reader')!
  const find=<T extends HTMLElement=HTMLElement>(q:string)=>reader.querySelector<T>(q)!
  const title=find('#dock-title')
  const info=find('.dock-projects')
  const records=[...info.querySelectorAll<HTMLElement>('[data-project]')].map(el=>({
    id:el.dataset.project!,el,name:el.querySelector('h3')!.textContent!,
    images:[...el.querySelector('template')!.content.querySelectorAll('img')],
  }))
  const page=info.closest<HTMLElement>('[data-page]')!
  const state=new ShowcaseState(records)
  const lens=new PerspectiveCamera()
  const eye=new Vector3(...world.projects.camera.eye)
  const target=new Vector3(...world.projects.camera.target)
  const forward=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye,target,lens.up))
  const galleryFrame=new Group()
  galleryFrame.name='Warehouse exhibition'
  galleryFrame.visible=false
  scene.add(galleryFrame)
  const backing=new Mesh(new PlaneGeometry(display.width+.36,display.height+.36),
    new MeshBasicMaterial({color:0x253e43}))
  backing.position.set(display.x,display.y,display.z-.06)
  galleryFrame.add(backing)
  const controls=instruments(galleryFrame,reader,lens,()=>state.mode==='active',signal)
  const selectors=[...reader.querySelectorAll<HTMLButtonElement>('#selector button')]
  const gallery=find('#gallery-bar')
  const arrows=[...gallery.querySelectorAll('button')]
  const counter=find<HTMLOutputElement>('#gallery-bar output')
  const status=find<HTMLOutputElement>('#media-state')
  const pages=find('#pages')
  const caption=find('#slides')
  const exit=find('#dock-close')
  const cover=painting(1128,660,signal)
  const header=painting(1536,208,signal)
  const banner=new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:header.texture,toneMapped:false}))
  // Letter the fittings for the approach shot too. In the settled view native
  // controls take over these faces, so text can be read, focused and scrolled.
  const lettering=painting(1200,640,signal)
  const preview=new Mesh(new PlaneGeometry(),new MeshBasicMaterial({
    map:lettering.texture,transparent:true,depthWrite:false,toneMapped:false,
  }))
  place(preview,[0,0,1200,640],.27,0)
  galleryFrame.add(banner,preview)
  const screen=slideScreen(galleryFrame,cover.texture,signal)
  let compact=false, reduced=false, lastWidth=0, lastHeight=0, boardWidth=0, centre=0
  let swing=0
  const dots:HTMLButtonElement[]=[]
  for (let i=0;i<Math.min(9,Math.max(0,...records.map(r=>r.images.length)));i++) {
    const b=document.createElement('button')
    pages.append(b)
    dots.push(b)
    b.addEventListener('click',()=>{
      const photo=Number(b.dataset.index)
      choose({project:state.index,photo},photo-state.visible.photo)
    },{signal})
  }

  function paint() {
    const item=records[state.index]
    const c=header.c
    c.fillStyle=ink
    c.fillRect(0,0,1536,208)
    c.fillStyle=gold
    c.save()
    if(compact) c.scale(1,.51)
    c.font='bold '+(compact?83:45)+'px system-ui'
    c.fillText('PROJECT   '+pad(state.index+1)+'   /   '+pad(records.length),768,compact?79:42)
    c.fillStyle=ivory
    const y=compact ? 244 : 132
    c.font='bold '+(compact?152:106)+'px "Segoe UI", sans-serif'
    if(c.measureText(item.name).width>1720) {
      const words=item.name.split(' ')
      let cut=1
      for(let i=2;i<words.length;i++) {
        if(Math.abs(words.slice(0,i).join(' ').length-item.name.length/2) <
          Math.abs(words.slice(0,cut).join(' ').length-item.name.length/2)) cut=i
      }
      c.font='bold '+(compact?108:68)+'px system-ui'
      const gap=compact ? 60 : 36
      c.fillText(words.slice(0,cut).join(' '),768,y-gap,1440)
      c.fillText(words.slice(cut).join(' '),768,y+gap,1440)
    } else c.fillText(item.name,768,y,1440)
    c.restore()
    header.texture.needsUpdate=true
    const art=cover.c
    art.fillStyle='#15555a'
    art.fillRect(0,0,1128,660)
    art.fillStyle='#ffffff16'
    for(let i=0;i<1128;i+=47) art.fillRect(i,0,2,660)
    for(let i=0;i<660;i+=47) art.fillRect(0,i,1128,2)
    art.save()
    art.translate(0,-300)
    emblem(art,item.id)
    art.restore()
    cover.texture.needsUpdate=true
  }

  function layout() {
    controls.reset()
    const item=records[state.index]
    if (!item) return
    const target=44*1200/boardWidth
    const consoleHeight=Math.max(76,target)
    const consoleY=compact ? 790 : 630-consoleHeight
    const withGallery=state.count>1
    const stripHeight=withGallery ? Math.max(62,target) : 0
    const stripY=compact ? 620 : consoleY-stripHeight-7
    const top=compact ? 188 : 116
    const head:Rect=compact ? [302,12,596,159] : [253,11,694,92]
    const frame:Rect=compact ? [12,top,1176,420] : [253,top,694,stripY-top-7]
    controls.panel(head)
    place(banner,head,.104,0)
    controls.panel(frame)
    place(screen.mesh,frame,.104,0)
    align(status,[frame[0],frame[1]+frame[3]-54,frame[2],50])
    const room=600*(lastWidth/boardWidth-1)-52
    const extend=!compact && state.mode==='active' && boardWidth<900 && room>40
      ? Math.min(235,room) : 0
    const sideWidth=compact ? 286 : 222+extend
    const sideHeight=compact ? 166 : 156
    selectors.forEach((button,i)=>{
      const name=records[i?state.next:state.previous].name
      button.querySelector('b')!.textContent=name
      button.title=name
      button.hidden=records.length<2
      if (!button.hidden) controls.key(button,[i?1188+extend-sideWidth:12-extend,10,sideWidth,sideHeight])
    })
    const panels=item.el.querySelectorAll<HTMLElement>('.overview,.credits')
    panels.forEach((panel,i)=>{
      panel.removeAttribute('style')
      panel.classList.remove('instrument')
      if (!compact) {
        const y=records.length>1 ? 184 : 12
        const rect:Rect=[i?966:12-extend,y,sideWidth,625-y]
        controls.panel(rect)
        align(panel,rect)
      }
    })
    gallery.hidden=!withGallery
    if (withGallery) {
      const span=compact?1180:696
      const cells=Math.max(1,Math.min(dots.length,state.count,Math.floor(span/target)-2))
      const cell=Math.min(span/(cells+2),stripHeight*1.25)
      const left=600-(cells+2)*cell/2
      const start=Math.min(Math.max(0,state.visible.photo-Math.floor(cells/2)),state.count-cells)
      controls.console([left-3,stripY,cell*(cells+2)+6,stripHeight])
      arrows.forEach((button,i)=>controls.key(button,[left+i*(cells+1)*cell,stripY,cell,stripHeight]))
      dots.forEach((b,i)=>{
        b.hidden=i>=cells
        if (b.hidden) return
        const n=start+i
        b.dataset.index=String(n)
        b.setAttribute('aria-label','Screenshot '+(n+1)+' of '+state.count)
        b.setAttribute('aria-current',String(n===state.visible.photo))
        controls.key(b,[left+(i+1)*cell,stripY,cell,stripHeight],true)
      })
      counter.value=(state.visible.photo+1)+' / '+state.count
    }
    const links=[...item.el.querySelectorAll<HTMLAnchorElement>('.project-links a')]
    const actions:HTMLElement[]=[...links,exit]
    const width=compact ? 1184 : 700
    const step=Math.min(width/actions.length,compact ? 416 : 262)
    controls.console([600-width/2,consoleY,width,consoleHeight])
    actions.forEach((button,i)=>controls.key(button,[600+step*(i-actions.length/2),consoleY,step,consoleHeight]))
    const c=lettering.c
    c.clearRect(0,0,1200,640)
    if(!compact) {
      c.fillStyle=ivory
      c.font='bold 25px system-ui'
      if(records.length>1) {
        c.fillText(records[state.previous].name,123,62,193)
        c.fillText(records[state.next].name,1077,62,193)
        c.font='bold 56px system-ui'
        c.fillText('←',123,116)
        c.fillText('→',1077,116)
      }
      c.font='bold 21px system-ui'
      actions.forEach((el,i)=>c.fillText(el===exit?'Exit':el.textContent!.trim(),
        600+step*(i+.5-actions.length/2),consoleY+consoleHeight/2,step-20))
      for(const [i,field] of ['strong','.label'].entries()) {
        const x=i?1077:123
        c.fillStyle=ivory
        c.fillRect(x-111,184,222,441)
        c.fillStyle=ink
        c.font='bold 26px system-ui'
        c.fillText(item.el.querySelector(field)!.textContent!,x,405,190)
        c.fillStyle='#ac5424'
        c.fillRect(x-41,443,82,5)
      }
    }
    lettering.texture.needsUpdate=true
    controls.feedback()
    if(state.mode==='inactive' || state.mode==='closing') exit.removeAttribute('style')
  }

  function publish() {
    const item=records[state.index]
    records.forEach(record=>record.el.hidden=item!==record)
    info.scrollTop=0
    for (const part of item.el.querySelectorAll('.overview,.credits')) part.scrollTop=0
    title.textContent=item.name
    paint()
    layout()
  }

  async function choose(target:Selection,direction:number) {
    if (state.mode==='inactive'||state.mode==='closing') return
    const revision=state.begin(target)
    const item=records[target.project]
    status.value=item.images.length?'Loading image…':''
    const supplied=item.images.length>0
    let texture:Texture|null=null
    while(item.images.length) {
      texture=await screen.cache.load(item.images[target.photo].src)
      if(signal.aborted || revision!==state.revision) return
      if(texture) break
      item.images.splice(target.photo,1)
      target.photo%=Math.max(1,item.images.length)
    }
    const changed=state.index!==target.project
    if(!state.commit(revision)) return
    // Keep the old title and image together until the target is ready.
    // Across projects wipe from the new emblem, never from unrelated media.
    if (changed || gallery.contains(document.activeElement)) title.focus({preventScroll:true})
    if(changed) {
      publish()
      swing=reduced?0:1
      screen.reveal(cover.texture,direction,true)
    } else layout()
    status.value=!texture && supplied ? 'Image unavailable' : ''
    caption.setAttribute('aria-label',item.images[target.photo]?.alt ?? item.name+' illustration')
    screen.reveal(texture??cover.texture,direction,reduced)
    if(item.images.length>1) {
      const next=(target.photo+1)%item.images.length
      void screen.cache.load(item.images[next].src,true)
    }
  }

  selectors.forEach((b,i)=>b.addEventListener('click',()=>{
    const dir=i?1:-1
    choose(state.project(dir),dir)
  },{signal}))
  arrows.forEach((b,i)=>b.addEventListener('click',()=>{
    const dir=i?1:-1
    choose(state.slide(dir),dir)
  },{signal}))
  reader.addEventListener('keydown',e=>{
    if(state.mode!=='active'||e.ctrlKey||e.altKey||e.metaKey) return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight') {
      e.preventDefault()
      const dir=e.key==='ArrowLeft'?-1:1
      if(!e.repeat && records.length>1) choose(state.project(dir),dir)
    } else if(e.key==='Enter' && !(e.target as Element).closest('button,a')) {
      e.preventDefault()
      if(!e.repeat) records[state.index].el.querySelector<HTMLAnchorElement>('[data-study]')?.click()
    }
  },{signal})
  signal.addEventListener('abort',()=>{
    state.cancel()
    pages.replaceChildren()
    reader.classList.remove('settled','compact')
    exit.removeAttribute('style')
    exit.classList.remove('instrument')
    controls.clear()
  },{once:true})

  function suspend() {
    state.cancel()
    screen.cache.cancel()
    screen.settle()
    controls.clear()
    swing = 0
    status.value = ''
  }

  function update(camera:PerspectiveCamera,dt:number,reduce:boolean) {
    reduced=reduce
    const open=docking.destination?.id==='projects' && docking.mode==='reading' && records.length>0
    const previous=state.mode
    state.frame(open,dt,reduce)
    const transfer=previous==='inactive' && !open ? 0 : state.passage(host,page)
    const entering=open && (previous==='inactive'||previous==='closing')
    const leaving=!open && (previous==='active'||previous==='opening')
    const {width,height}=camera.view!
    if (leaving) suspend()
    if(width!==lastWidth || height!==lastHeight || entering || leaving) {
      const initial=!lastWidth
      lastWidth=width
      lastHeight=height
      compact=open && width<740 && height>width
      boardWidth=Math.min(width*(compact ? .9 : .81),height*1.22)
      centre=compact ? Math.max(97+boardWidth*.2667,height*.253) : height*.562
      reader.style.setProperty('--board',boardWidth+'px')
      reader.style.setProperty('--centre',centre+'px')
      reader.classList.toggle('compact',compact)
      if(records.length) {
        if(initial) {
          publish()
          screen.reveal(cover.texture,1,true)
        } else {
          paint()
          layout()
        }
      }
      if(entering) choose({...state.visible},1)
    }
    if(previous!==state.mode) {
      if (state.mode==='active' && !entering) layout()
      preview.visible=state.mode!=='active'
      reader.dataset.showcase=state.mode
      reader.classList.toggle('settled',state.mode==='active')
    }
    if(swing || banner.rotation.x) {
      swing=reduce?0:Math.max(0,swing-dt*3.5)
      banner.rotation.x=.014*Math.sin(Math.PI*swing)
    }
    if(screen.update(dt,reduce)===1 && state.transition==='revealing') state.transition='idle'
    const t=state.progress
    galleryFrame.visible=t>0
    const reveal=Math.min(1,t*1.6)
    galleryFrame.scale.y=reveal
    galleryFrame.position.y=(display.y-display.height/2)*(1-reveal)
    if(!t) return camera
    const mix=transfer
    lens.position.copy(camera.position).lerp(eye,mix)
    lens.quaternion.copy(camera.quaternion).slerp(forward,mix)
    lens.fov=camera.fov
    lens.near=camera.near
    lens.far=camera.far
    const zoom=boardWidth*2*11*Math.tan(camera.fov*Math.PI/360)/(height*display.width)
    lens.zoom=camera.zoom+(zoom-camera.zoom)*mix
    lens.setViewOffset(width,height,camera.view!.offsetX*(1-mix),
      camera.view!.offsetY*(1-mix)+(height/2-centre)*mix,width,height)
    return lens
  }
  return { update, suspend }
}

