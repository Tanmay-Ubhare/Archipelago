import {
  CanvasTexture, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Quaternion,
  SRGBColorSpace, Vector3, type Scene,
} from 'three'
import { display } from './projectPort'
import type { Docking } from './docking'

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

function paintedBoard(scene: Scene, signal: AbortSignal) {
  const surface = document.createElement('canvas')
  surface.width=1920
  surface.height=1024
  const c=surface.getContext('2d')!
  const texture=new CanvasTexture(surface)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=4
  const panel=new Mesh(new PlaneGeometry(display.width,display.height),
    new MeshBasicMaterial({map:texture,toneMapped:false}))
  panel.name='Project pavilion display'
  panel.position.set(display.x,display.y,display.z)
  scene.add(panel)
  signal.addEventListener('abort',()=>texture.dispose(),{once:true})

  return (item: HTMLElement, number: number, count: number, compact: boolean, reading: boolean) => {
    c.fillStyle=ink
    c.fillRect(0,0,1920,1024)
    c.textAlign='center'
    c.fillStyle=gold
    c.font='bold 36px system-ui'
    c.fillText('P R O J E C T    '+pad(number)+'   /   '+pad(count),960,69)
    c.fillStyle=ivory
    c.font='bold 118px "Segoe UI", sans-serif'
    c.fillText(item.querySelector('h3')!.textContent!,960,195,1430)
    c.fillStyle=gold
    c.fillRect(0,229,1920,8)
    const width = compact ? 1920 : 1128
    c.fillStyle='#15555a'
    c.fillRect(0,237,width,787)
    c.fillStyle='#ffffff16'
    for(let i=0;i<width;i+=49) c.fillRect(i,237,2,787)
    for(let i=237;i<1024;i+=49) c.fillRect(0,i,width,2)
    c.save()
    c.translate((width-1128)/2,reading && !compact ? -55 : 0)
    emblem(c,item.dataset.project!)
    c.restore()
    if (!compact) {
      c.fillStyle=gold
      c.fillRect(width,237,792,787)
      c.fillStyle=ivory
      c.fillRect(width+10,237,782,787)
      if (!reading) {
        c.fillStyle=ink
        c.font='bold 64px system-ui'
        c.fillText(item.querySelector('strong')!.textContent!,1528,568,706)
        c.fillStyle='#a94127'
        c.font='bold 45px system-ui'
        c.fillText(item.querySelector('.label')!.textContent!.toUpperCase(),1528,675)
      }
    }
    texture.needsUpdate=true
  }
}

export function createShowcase(host: HTMLElement, scene: Scene, docking: Docking, signal: AbortSignal) {
  const reader = host.querySelector<HTMLDialogElement>('#dock-reader')!
  const title = reader.querySelector<HTMLElement>('#dock-title')!
  const info = reader.querySelector<HTMLElement>('.dock-projects')!
  const items = [...info.querySelectorAll<HTMLElement>('[data-project]')]
  const selectors = reader.querySelectorAll<HTMLButtonElement>('#selector button')
  const gallery = reader.querySelector<HTMLElement>('#gallery-bar')!
  const slideButtons = gallery.querySelectorAll('button')
  const slides = reader.querySelector<HTMLElement>('#slides')!
  const counter = gallery.querySelector('output')!
  const paint = paintedBoard(scene,signal)
  let index=0, photo=0, request=0
  let media: HTMLImageElement[]=[]
  let compact=false, reading=false
  const current=()=>items[index]

  function repaint() {
    if (current()) paint(current(),index+1,items.length,compact,reading)
  }

  function showPhoto(direction=0) {
    const token=++request
    if (media.length<2 && gallery.contains(document.activeElement)) title.focus({preventScroll:true})
    gallery.hidden=media.length===0
    if (!media.length) {
      slides.replaceChildren()
      return
    }
    photo=(photo+direction+media.length)%media.length
    counter.value=(photo+1)+' / '+media.length
    slideButtons.forEach(b=>b.hidden=media.length<2)
    const asset=media[photo]
    const image=new Image()
    image.alt=asset.alt
    image.decoding='async'
    image.onload=()=>{
      if (signal.aborted || token!==request) return
      slides.replaceChildren(image)
    }
    image.onerror=()=>{
      if (signal.aborted || token!==request) return
      media.splice(photo,1)
      showPhoto()
    }
    image.src=asset.src
  }

  function select(direction:number) {
    if (!items.length) return
    if (reading) title.focus({preventScroll:true})
    index=(index+direction+items.length)%items.length
    items.forEach((item,i)=>item.hidden=i!==index)
    info.scrollTop=0
    slides.replaceChildren()
    photo=0
    media=[...current().querySelector('template')!.content.querySelectorAll('img')]
    if (reading) showPhoto()
    repaint()
  }

  selectors.forEach((button,i)=>{
    button.disabled=items.length<2
    button.addEventListener('click',()=>select(i?1:-1),{signal})
  })
  slideButtons.forEach((button,i)=>button.addEventListener('click',()=>showPhoto(i?1:-1),{signal}))
  reader.addEventListener('keydown',event=>{
    if (!reading || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key==='ArrowLeft'||event.key==='ArrowRight') {
      event.preventDefault()
      if (!event.repeat) select(event.key==='ArrowLeft'?-1:1)
    } else if (event.key==='Enter' && !(event.target as Element).closest('a,button')) {
      event.preventDefault()
      if (!event.repeat) current()?.querySelector<HTMLAnchorElement>('[data-study]')?.click()
    }
  },{signal})
  select(0)

  // Blend a separate lens with the live follow view. The normal orbit never changes.
  const lens=new PerspectiveCamera()
  const eye=new Vector3(display.x,display.y,display.z+11)
  const forward=new Quaternion()
  let progress=0, lastWidth=0, lastHeight=0, boardWidth=0, centre=0
  return (camera:PerspectiveCamera,dt:number,reduced:boolean)=>{
    const active=docking.destination?.id==='projects' && docking.mode==='reading' && !!items.length
    const {width,height}=camera.view!
    const resize=width!==lastWidth || height!==lastHeight
    if (resize || active!==reading) {
      lastWidth=width
      lastHeight=height
      compact=width<690 && height>width
      const changed=active!==reading
      reading=active
      if(changed && active) showPhoto()
      if(changed && !active) { request++; slides.replaceChildren() }
      boardWidth=Math.min(width*(compact ? .87 : .75),height*(compact ? .91 : 1.21))
      centre=compact ? Math.max(88+boardWidth*.27,height*.255) : height*.558
      reader.style.setProperty('--board',boardWidth+'px')
      reader.style.setProperty('--centre',centre+'px')
      reader.classList.toggle('compact',compact)
      repaint()
    }
    progress=reduced?Number(active):Math.max(0,Math.min(1,progress+dt*(active?1.65:-2.8)))
    if (reader.classList.contains('settled') !== (progress===1)) {
      reader.classList.toggle('settled',progress===1)
    }
    if(!progress) return camera
    const mix=progress*progress*(3-2*progress)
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
}

