import { CanvasTexture, PlaneGeometry, SRGBColorSpace, CircleGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, ShaderMaterial, Shape } from 'three'
import { Geometry } from '../terrain/geometry'
import type { physicalKeys } from '../navigation/physicalKeys'

export function astrolabe(room:Group, screen:HTMLElement, cards:HTMLElement[],
    keys:ReturnType<typeof physicalKeys>,select:(index:number)=>void,signal:AbortSignal){
  const dial=new Group()
  dial.position.set(-1.46,3.52,-.19)
  room.add(dial)
  const sky=new Mesh(new CircleGeometry(1.37,64),new ShaderMaterial({
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 st;
      void main(){
        vec2 p=st*26.;
        float seed=fract(sin(dot(floor(p),vec2(17.3,91.2)))*473.9);
        float dust=step(.76,seed)*(1.-smoothstep(.01,.095,length(fract(p)-.5)));
        gl_FragColor=vec4(vec3(.011,.037,.091)+vec3(.6,.5,.3)*dust,1.);
        #include <colorspace_fragment>
      }`
  }))
  dial.add(sky)
  const rim=new Geometry()
  for(const r of [.45,.95,1.36])rim.ring([0,0,.02],[r,r,.14],0xcba14b)
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30
    rim.box([1.25*Math.sin(a),1.25*Math.cos(a),.04],[.024,i%5?.063:.14,.035],0xffca68,[0,0,-a])
  }
  dial.add(rim.build('Divided azimuth ring',false))
  const arm=new Geometry()
  arm.post([0,0,0],[0,.95,0],.043,0xffca68)
  arm.post([0,0,-.04],[0,0,.13],.14,0xb57826)
  const needle=arm.build('Bearing needle',false)
  needle.position.z=.11
  dial.add(needle)
  const shape=new Shape()
  for(let j=0;j<10;j++){
    const r=j%2?.082:.19,a=j*Math.PI/5
    const x=Math.sin(a)*r,y=Math.cos(a)*r
    if(!j)shape.moveTo(x,y)
    else shape.lineTo(x,y)
  }
  shape.closePath()
  const star=new ExtrudeGeometry(shape,{depth:.048,bevelThickness:.014,bevelSize:.014,bevelSegments:1})
  const buttons=document.createElement('div')
  buttons.className='constellation'
  screen.append(buttons)
  const points=cards.map((card,i)=>{
    const angle=i*2*Math.PI/cards.length
    const cap=new Mesh(star,new MeshBasicMaterial({color:0xffbd51}))
    cap.position.set(.96*Math.sin(angle),.96*Math.cos(angle),.16)
    cap.name=card.querySelector('h3')!.textContent
    dial.add(cap)
    const button=document.createElement('button')
    button.textContent='★'
    button.setAttribute('aria-label',cap.name)
    button.addEventListener('click',()=>select(i),{signal})
    buttons.append(button)
    keys(dial,cap.name,[cap.position.x,cap.position.y,.18],[.61,.61,.23],()=>button.click(),
      v=>{cap.scale.setScalar(1+v*.12);cap.position.z=.16-.04*v})
    return {cap,button}
  })
  signal.addEventListener('abort',()=>buttons.remove(),{once:true})
  // Keep the selected evidence on the instrument even when the text reflows
  // below the dial in portrait. Rasterise only when selection changes.
  const scroll=document.createElement('canvas')
  scroll.width=640;scroll.height=416
  const paint=scroll.getContext('2d')!
  const texture=new CanvasTexture(scroll)
  texture.colorSpace=SRGBColorSpace
  const panel=new Mesh(new PlaneGeometry(2.72,1.77),new MeshBasicMaterial({map:texture}))
  panel.position.set(1.49,3.41,-.18)
  room.add(panel)
  signal.addEventListener('abort',()=>texture.dispose(),{once:true})
  let last=-1
  return (index:number,dt:number,reduced:boolean)=>{
    if(index!==last){
      points.forEach(({cap,button},i)=>{
        button.setAttribute('aria-pressed',String(index===i))
        cap.material.color.setHex(index===i?0xff681e:0xffcf68)
      })
      paint.fillStyle='#f5dfb6'
      paint.fillRect(0,0,640,416)
      paint.textAlign='center'
      const card=cards[index]
      const link=card.querySelector('a')
      for(const [i,label] of ['DISCIPLINE',card.querySelector('h3')!.textContent,'EVIDENCE',
          link?.textContent.replace('View project · ','').replace('↗','').trim()??''].entries()){
        paint.fillStyle=i%2?'#103b45':'#9b4e29'
        paint.font=i%2?'bold 54px Georgia':'bold 33px system-ui'
        paint.fillText(label,320,76+i*94,580)
      }
      texture.needsUpdate=true
      last=index
    }
    const delta=-index*2*Math.PI/cards.length-needle.rotation.z
    needle.rotation.z+=Math.atan2(Math.sin(delta),Math.cos(delta))*(reduced?1:1-Math.exp(-10*dt))
    room.userData.aim(index,cards.length,dt,reduced)
  }
}
