import type { Boundaries } from '../navigation/collisions'
import type { Geometry, Point } from '../terrain/geometry'

const oak=0x784127, honey=0xce8840, linen=0xffefc4, tar=0x263746

// Each waterline section also supplies the hull's collision envelope.
export function mooredVessels(g:Geometry,bounds?:Boundaries){
  function vessel(x:number,z:number,angle:number,length:number,kind:'brig'|'packet'|'skiff'|'trawler'){
    const skiff=kind==='skiff'||kind==='trawler'
    const c=Math.cos(angle),s=Math.sin(angle),r=length*.18
    const p=(u:number,h:number,v=0):Point=>[x+c*u-s*v,h,z+s*u+c*v]
    const box=(u:number,h:number,v:number,w:number,y:number,d:number,color:number)=>
      g.box(p(u,h,v),[w,y,d],color,[0,-angle,0])
    const width=(t:number)=>r*Math.pow(Math.sin(Math.PI*t),.66)
    const lip=(t:number)=>r*(.74+.34*Math.pow(2*t-1,4))
    const at=(t:number,side:number,f:number)=>p((t-.5)*length,-.52+(lip(t)+.52)*f,width(t)*side*(.65+.35*f))
    for(let i=0;i<20;i++){
      const a=i/20,b=(i+1)/20
      const [cx,,cz]=p(((a+b)/2-.5)*length,0)
      if(i%2===0)bounds?.circle(cx,cz,Math.max(.3,width(b)))
      g.face(0xd39b61,at(a,-1,1),at(a,1,1),at(b,1,1),at(b,-1,1))
      for(const d of [-1,1]){
        const colors=[tar,oak,0x995830,honey]
        colors.forEach((color,k)=>g.face(color,at(a,d,k/4),at(b,d,k/4),at(b,d,(k+1)/4),at(a,d,(k+1)/4)))
        g.post(at(a,d,1),at(b,d,1),skiff ? .052:.105,skiff?linen:tar)
        if(!skiff&&i>1&&i<19&&i%2===0)g.post(at(a,d,.62),at(a,d,.77),.13,tar)
      }
    }
    const y=.79*r
    if(kind==='trawler'){
      box(-.76,y+.55,0,1.57,1.28,1.49,linen)
      box(-.76,y+.84,0,1.63,.46,1.51,tar)
      for(const i of [-1,0,1])box(-.76+i*.78,y+.84,0,.09,.53,1.54,linen)
      box(-.76,y+1.28,0,1.84,.16,1.68,honey)
      g.post(p(.53,y),p(.53,4.25),.052,oak)
      g.post(p(.53,4.14),p(2.38,y),.018,tar)
      g.post(p(.53,3.93),p(-1.4,y+1.42),.018,tar)
      return
    }
    if(skiff){
      for(const u of [-.21,0,.21])box(u*length,y,0,.42,.13,1.69*r,linen)
      return
    }
    // Quarterdeck, rails, skylight and a pair of rope-bound barrels.
    box(-length*.29,y+.29,0,length*.21,.67,r*1.23,oak)
    box(-length*.29,y+.67,0,length*.23,.12,r*1.31,honey)
    box(0,y+.19,0,1.43,.43,1.17,tar)
    for(let j=-2;j<=2;j++)box(j*.28,y+.44,0,.12,.08,1.17,honey)
    for(const d of [-1,1]){
      for(let j=2;j<18;j++){
        const rail=(t:number)=>p((t-.5)*length,lip(t)+.54,width(t)*d)
        g.post(rail(j/20),rail((j+1)/20),.065,honey)
        g.post(at(j/20,d,1),rail(j/20),.052,oak)
      }
      g.post(p(1,y,d*r*.58),p(1,y+.92,d*r*.58),.39,oak)
      for(const k of [.18,.68])g.post(p(1,y+k,d*r*.58),p(1,y+k+.08,d*r*.58),.41,tar)
    }
    g.post(p(length*.34,y),p(length*.66,y*2),.12,oak)
    for(const u of kind==='brig'?[-3,2.2]:[0]){
      const h=length*(u<0?.76:.91)
      g.post(p(u,y),p(u,h),.14,oak)
      g.face(0xde4a26,p(u,h),p(u,h-1.2),p(u-3,h-.43))
      for(const d of [-1,1]){
        for(let j=-1;j<=1;j++)g.post(p(u,h*.8),p(u+j,y,d*r*.85),.035,tar)
        g.post(p(u,h-.8),p(length*.41*d,y*1.25),.032,tar)
      }
      for(const f of [.52,.76]){
        const w=length*(1-f)*.31
        g.post(p(u-w,h*f,-w),p(u+w,h*f,w),.094,oak)
        if(kind==='brig')g.post(p(u-w,h*f-.28,-w),p(u+w,h*f-.28,w),.31,linen)
        else g.face(linen,p(u-w,h*f,-w),p(u+w,h*f,w),p(u+w,h*(f-.21),w),p(u-w,h*(f-.21),-w))
      }
    }
  }
  vessel(-8.34,-4.16,1.56,4.72,'trawler')
  vessel(-142,11,-.4,17,'brig')
  vessel(-36,13,-.65,12,'packet')
  for(const [x,z,a] of [[11.8,-6.72,-.47],[111,-21,.7],[124,-27,.5],[-116,-20,.3]])
    vessel(x,z,a,6,'skiff')
}
