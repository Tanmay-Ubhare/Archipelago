import type { Boundaries } from './collisions'
import type { Geometry, Point } from './geometry'

const oak=0x784127, honey=0xce8840, linen=0xffefc4, tar=0x263746

// Each waterline section also supplies the hull's collision envelope.
export function mooredVessels(g:Geometry,bounds?:Boundaries){
  function vessel(x:number,z:number,angle:number,length:number,kind:'brig'|'packet'|'cargo'|'skiff'){
    const cargo=kind==='cargo', skiff=kind==='skiff'
    const c=Math.cos(angle),s=Math.sin(angle),r=length*(cargo ? .145:.18)
    const p=(u:number,h:number,v=0):Point=>[x+c*u-s*v,h,z+s*u+c*v]
    const box=(u:number,h:number,v:number,w:number,y:number,d:number,color:number)=>
      g.box(p(u,h,v),[w,y,d],color,[0,-angle,0])
    const width=(t:number)=>r*Math.pow(Math.sin(Math.PI*t),cargo ? .34:.66)
    const lip=(t:number)=>r*(.74+.34*Math.pow(2*t-1,4))
    const at=(t:number,side:number,f:number)=>p((t-.5)*length,-.52+(lip(t)+.52)*f,width(t)*side*(.65+.35*f))
    for(let i=0;i<20;i++){
      const a=i/20,b=(i+1)/20
      const [cx,,cz]=p(((a+b)/2-.5)*length,0)
      if(i%2===0)bounds?.circle(cx,cz,Math.max(.3,width(b)))
      g.face(0xd39b61,at(a,-1,1),at(a,1,1),at(b,1,1),at(b,-1,1))
      for(const d of [-1,1]){
        const colors=cargo?[0xbf442d,tar,tar,linen]:[tar,oak,0x995830,honey]
        colors.forEach((color,k)=>g.face(color,at(a,d,k/4),at(b,d,k/4),at(b,d,(k+1)/4),at(a,d,(k+1)/4)))
        g.post(at(a,d,1),at(b,d,1),skiff ? .052:.105,skiff?linen:tar)
        if(!skiff&&i>1&&i<19&&i%2===0)g.post(at(a,d,.62),at(a,d,.77),.13,tar)
      }
    }
    const y=.79*r
    if(skiff){
      for(const u of [-.21,0,.21])box(u*length,y,0,.42,.13,1.69*r,linen)
      return
    }
    if(cargo){
      box(-5,y+1.42,0,3.6,3.12,4.16,linen)
      box(-5,y+2.5,0,3.7,.73,4.24,tar)
      box(-5,y+3.1,0,4,.37,4.52,linen)
      g.post(p(-5.9,y+3),p(-5.9,y+5),.61,tar)
      g.post(p(-5.9,y+4),p(-5.9,y+4.6),.64,0xe45f37)
      for(const u of [-1,2.9,6.8])for(const v of [-1,1]){
        box(u,y+.83,v,3.68,1.81,1.87,v<0?0xcc512e:u<1?0xe7ac37:0x347f89)
        for(let j=-4;j<=4;j++)box(u+j*.37,y+1.75,v,.065,.06,1.72,0xf7c68b)
      }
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
  vessel(-142,11,-.4,17,'brig')
  vessel(-36,13,-.65,12,'packet')
  vessel(17,-85,1.57,22,'cargo')
  for(const [x,z,a] of [[-15,29,1.5],[-5,30,1.8],[10,28,.35],[111,-21,.7],[124,-27,.5],[-116,-20,.3]])
    vessel(x,z,a,6,'skiff')
}
