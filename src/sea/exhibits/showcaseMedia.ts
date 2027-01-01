import { Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Texture, type Object3D } from 'three'

// One foreground request and one speculative request. Visible and incoming
// textures stay pinned until the reveal has completed.
export class SlideCache {
  private cache = new Map<string,Texture>()
  private loading = new Map<string,{promise:Promise<Texture|null>; cancel:()=>void}>()
  private pinned=new Set<Texture>()
  private limit:number
  constructor(limit=5) { this.limit=limit }

  retain(...textures:Texture[]) {
    this.pinned=new Set(textures)
    this.trim()
  }

  private trim() {
    for (const [url,texture] of this.cache) {
      if (this.cache.size<=this.limit) break
      if (!this.pinned.has(texture)) {
        this.cache.delete(url)
        texture.dispose()
      }
    }
  }

  load(url:string,preload=false):Promise<Texture|null> {
    const hit=this.cache.get(url)
    if(hit) {
      this.cache.delete(url)
      this.cache.set(url,hit)
      return Promise.resolve(hit)
    }
    const pending=this.loading.get(url)
    if(pending) return pending.promise
    if(this.loading.size>=2) {
      if(preload) return Promise.resolve(null)
      this.loading.values().next().value?.cancel()
    }
    const image=new Image()
    image.crossOrigin='anonymous'
    let finish:(result:Texture|null)=>void
    const promise=new Promise<Texture|null>(resolve=>{finish=resolve})
    const complete=(texture:Texture|null)=>{
      image.onload=image.onerror=null
      this.loading.delete(url)
      if(texture) {
        this.cache.set(url,texture)
        this.trim()
      }
      finish(texture)
    }
    image.onload=()=>{
      const texture=new Texture(image)
      texture.colorSpace=SRGBColorSpace
      texture.needsUpdate=true
      complete(texture)
    }
    image.onerror=()=>complete(null)
    this.loading.set(url,{promise,cancel(){complete(null);image.removeAttribute('src')}})
    image.src=url
    return promise
  }

  cancel() { for(const task of this.loading.values()) task.cancel() }
  dispose() {
    this.cancel()
    for(const texture of this.cache.values()) texture.dispose()
    this.cache.clear()
    this.pinned.clear()
  }
}

export function slideScreen(scene:Object3D,cover:Texture,signal:AbortSignal) {
  const cache=new SlideCache()
  const uniforms={
    outgoing:{value:cover},incoming:{value:cover},progress:{value:1},direction:{value:1},
    panelAspect:{value:1},oldAspect:{value:1},newAspect:{value:1},
  }
  const material=new ShaderMaterial({
    uniforms,toneMapped:false,
    vertexShader:`
      varying vec2 coord;
      void main() {
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D outgoing,incoming;
      uniform float progress,direction,panelAspect,oldAspect,newAspect;
      vec3 fit(sampler2D photo,float aspect,float offset){
        vec2 scale=max(vec2(1.),vec2(panelAspect/aspect,aspect/panelAspect));
        vec2 uv=(coord-.5+vec2(offset,0.))*scale+.5;
        if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec3(.006,.032,.039);
        return texture2D(photo,uv).rgb;
      }
      void main(){
        float t=smoothstep(0.,1.,progress);
        float x=direction>0.?coord.x:1.-coord.x;
        float mask=smoothstep(.93,1.07,x+t*1.08);
        vec3 a=fit(outgoing,oldAspect,.028*t*direction);
        vec3 b=fit(incoming,newAspect,-.028*(1.-t)*direction);
        gl_FragColor=vec4(mix(a,b,mask),1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh=new Mesh(new PlaneGeometry(),material)
  mesh.name='Pavilion gallery glass'
  scene.add(mesh)
  signal.addEventListener('abort',()=>cache.dispose(),{once:true})
  function ratio(texture:Texture) {
    const source=texture.image as HTMLImageElement | HTMLCanvasElement
    return source.width/source.height
  }
  function settle() {
    uniforms.progress.value=1
    uniforms.outgoing.value=uniforms.incoming.value
    uniforms.oldAspect.value=uniforms.newAspect.value
    cache.retain(uniforms.incoming.value)
  }
  function reveal(texture:Texture,direction:number,instant:boolean) {
    uniforms.outgoing.value=uniforms.incoming.value
    uniforms.oldAspect.value=uniforms.newAspect.value
    uniforms.incoming.value=texture
    uniforms.newAspect.value=ratio(texture)
    uniforms.direction.value=direction
    cache.retain(uniforms.outgoing.value,texture)
    if(instant || texture===uniforms.outgoing.value) settle()
    else uniforms.progress.value=0
  }
  return {mesh,cache,reveal,settle,
    update(dt:number,reduced:boolean) {
      uniforms.panelAspect.value=mesh.scale.x/mesh.scale.y
      if(uniforms.progress.value<1) {
        uniforms.progress.value+=dt/.32
        if(reduced || uniforms.progress.value>=1) settle()
      }
      return uniforms.progress.value
    },
  }
}
