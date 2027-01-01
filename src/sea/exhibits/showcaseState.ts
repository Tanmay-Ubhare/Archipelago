export type Mode = 'inactive' | 'opening' | 'active' | 'closing'
export type Selection = { project:number; photo:number }
type RecordInfo = { id:string; images:readonly unknown[] }
const wrap = (n:number,count:number) => count ? (n%count+count)%count : 0

export class ShowcaseState {
  mode: Mode = 'inactive'
  progress = 0
  transition: 'idle' | 'loading' | 'revealing' = 'idle'
  revision = 0
  visible: Selection = {project:0,photo:0}
  requested = this.visible
  records: readonly RecordInfo[]

  constructor(records:readonly RecordInfo[]) { this.records = records }
  get index() {return this.visible.project}
  get id() {return this.records[this.index]?.id}
  get previous() {return wrap(this.index-1,this.records.length)}
  get next() {return wrap(this.index+1,this.records.length)}
  get count() {return this.records[this.index]?.images.length ?? 0}

  private photos=new Map<string,number>()

  project(delta:number) {
    const project=wrap(this.requested.project+delta,this.records.length)
    const record=this.records[project]
    return {project,photo:record?wrap(this.photos.get(record.id)??0,record.images.length):0}
  }

  slide(delta:number) {
    const base=this.requested.project===this.index ? this.requested.photo : this.visible.photo
    return {project:this.index,photo:wrap(base+delta,this.count)}
  }

  begin(target:Selection) {
    this.requested=target
    this.transition='loading'
    return ++this.revision
  }

  commit(revision:number) {
    if (revision!==this.revision) return false
    this.visible=this.requested
    if(this.id)this.photos.set(this.id,this.visible.photo)
    this.transition='revealing'
    return true
  }

  cancel() {
    this.revision++
    this.requested=this.visible
    this.transition='idle'
  }

  // Opaque midpoint prevents a sightline through the roof on inland approaches.
  passage(host:HTMLElement, page:HTMLElement) {
    const t=this.progress
    if(page.inert!==(this.mode!=='active'))page.inert=this.mode!=='active'
    if(t===0 || t===1) {
      if(host.dataset.passage)delete host.dataset.passage
    } else host.dataset.passage=String(Math.max(0,Math.abs(2*t-1)*1.35-.32))
    return t<.5 ? t*.18 : 1-(1-t)*.18
  }

  frame(open:boolean,dt:number,reduced:boolean) {
    this.progress=reduced ? Number(open) : Math.max(0,Math.min(1,this.progress+dt*(open?1.65:-2.8)))
    this.mode=open ? (this.progress===1?'active':'opening') : (this.progress===0?'inactive':'closing')
  }
}
