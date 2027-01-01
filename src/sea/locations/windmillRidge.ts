import { ShapeUtils, Vector2, type Group } from 'three'
import type { Boundaries } from '../navigation/collisions'
import { Geometry, randomSequence, type Point } from '../terrain/geometry'
import { landmarks, ridgeCoast } from '../world/geography'
import { glyphs } from './home/homeVillage'

type Motion=(time:number,heightAt?:(x:number,z:number)=>number)=>void
type Plan=[number,number]
const tau=Math.PI*2
const wood=0x845231, beam=0x57351e, oak=0xa36f40, canvas=0xffedc2, tile=0xb65133
const ashlar=[0x948675,0xb1a28b,0x817769,0xb6aa97,0xa09681]
const earth=[0x937047,0x906144,0x795037,0xb68956]
const grass=[0xa4b648,0xb1bc55,0x98ad43,0xacc054,0x9faf45]
const farm=ridgeCoast.height, fields=3.03, hill=4.47, summit=5.72

function frame(x:number,y:number,z:number,yaw=0){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return (u:number,h:number,v:number):Point=>[x+c*u+s*v,y+h,z-s*u+c*v]
}

// Keep the tops level for the foundations and facet the sod lips separately.
function terrace(g:Geometry,outline:Plan[],bottom:number,top:number,coast=false){
  const ring=outline.map(([x,z])=>new Vector2(x,z))
  const centre=ring.reduce((sum,v)=>sum.add(v),new Vector2()).divideScalar(ring.length)
  const p=(i:number,k:number):Point=>{
    const v=ring[i%ring.length],d=centre.clone().sub(v).normalize()
    const inset=[0,.19,.31,coast ? .76:.49][k]
    return [v.x+d.x*inset,[bottom,top-.55+.096*Math.sin(i*4),top-.16,top][k],v.y+d.y*inset]
  }
  for(let i=0;i<ring.length;i++)for(let k=0;k<3;k++){
    const a=p(i,k),b=p(i+1,k),c=p(i+1,k+1),d=p(i,k+1)
    const palette=k===2?grass:coast?[0xe4bf80,0xcda471,0xf2cf94,0xe4bb86]:earth
    g.face(palette[(i+k)%4],a,b,c)
    g.face(palette[(3*i+k+1)%4],a,c,d)
  }
  const topRing=ring.map((_,i)=>new Vector2(p(i,3)[0],p(i,3)[2]))
  for(const [a,b,c] of ShapeUtils.triangulateShape(topRing,[]))g.face(grass[(a+b+c)%5],p(a,3),p(b,3),p(c,3))
}

function landscape(g:Geometry){
  const outer=ridgeCoast.outline.map(([x,z]):Plan=>[ridgeCoast.dx-x,ridgeCoast.dz-z])
  terrace(g,outer,-.69,farm,true)
  terrace(g,[[-10.73,-1.82],[-7.6,-5.49],[-3.45,-8.56],[1.27,-5.1],[2.1,-3.25],
    [4.2,-1.84],[4.18,.03],[1.32,2.08],[-1.34,2.12],[-2.81,1.09],[-6.77,.07]],farm-.21,fields)
  terrace(g,[[-8.35,-4.24],[-5.16,-7.55],[-3.03,-8.42],[-.47,-5.96],[-.43,-3.77],
    [-2.33,-2.34],[-5.15,-1.85],[-7.26,-2.69]],fields-.18,hill)
  terrace(g,[[-3.88,-9.11],[1.14,-11.49],[5.36,-9.35],[7.48,-7.02],[5.1,-4.12],
    [3.46,-3.55],[1.52,-4.96],[-.8,-6.94]],farm-.18,hill)
  terrace(g,[[-3.24,-9.39],[.86,-11.16],[3.92,-9.56],[3.81,-7.95],[2.59,-6.72],
    [.72,-5.85],[-1.39,-6.53]],hill-.2,summit)
  terrace(g,[[3.14,-4.31],[6.19,-8.71],[9.44,-5.92],[11.25,-3.54],[8.24,-1.03],
    [5.88,-1.73]],farm-.15,fields)
  // A low grass shoulder overlooks the eastern channel.
  terrace(g,[[-14.45,1.78],[-11.58,-1.92],[-9.76,-2.16],[-10.72,.73],[-13.29,2.35]],farm-.1,fields)
}

function trail(g:Geometry,points:Point[],width:number,planks=false){
  for(let i=1;i<points.length;i++){
    const [x,y,z]=points[i-1],[u,h,v]=points[i]
    const dx=u-x,dz=v-z,length=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz)
    const steps=Math.max(1,Math.ceil(Math.abs(h-y)/.19),planks?Math.ceil(length/.24):1)
    for(let j=0;j<steps;j++){
      const f=(j+.5)/steps
      const thick=planks ? .116 : steps===1 ? .035 : Math.abs(h-y)*f+.18
      const tint=planks?(j%2?oak:wood):steps===1?0xe1b574:ashlar[j%5]
      const overlap=planks ? -.012 : steps===1 ? .24 : .025
      g.box([x+dx*f,y+(h-y)*f+.026-thick/2,z+dz*f],[width,thick,length/steps+overlap],tint,[0,yaw,0])
    }
    if(steps===1&&!planks)g.post([u,h-.014,v],[u,h+.028,v],width*.51,0xe1b574)
  }
}

function fence(g:Geometry,y:number,path:Plan[]){
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i],n=Math.ceil(Math.hypot(a-x,b-z)/.84)
    for(let j=i===1?0:1;j<=n;j++){
      const u=x+(a-x)*j/n,v=z+(b-z)*j/n
      g.box([u,y+.253,v],[.086,.623,.088],beam)
    }
    for(const h of [.19,.445])g.post([x,y+h,z],[a,y+h,b],.041,wood)
  }
}

function mill(site:Group,g:Geometry,animate:Motion[],x:number,y:number,z:number,phase:number){
  const p=frame(x,y,z,.28)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    for(let j=0;j<5;j++){
      const angle=a+(j%2)*Math.PI/12
      g.beveledBox(p(.935*Math.sin(angle),.102+j*.203,.935*Math.cos(angle)),[.535,.205,.208],ashlar[(i*7+j*3)%5],[0,.28+angle,0])
    }
  }
  g.post(p(0,-.12,0),p(0,1.04,0),.94,0x746b62)
  const corner=(i:number,h:number,r:number)=>p(Math.sin(i*tau/8+Math.PI/8)*r,h,Math.cos(i*tau/8+Math.PI/8)*r)
  for(let i=0;i<8;i++){
    for(let j=0;j<14;j++){
      const r=1.107-.021*j,h=1.02+j*.146
      g.face([0x996338,0x845330,0x97623b,0x905b35][(j+i)%4],corner(i,h,r),corner(i+1,h,r),corner(i+1,h+.147,r-.021),corner(i,h+.147,r-.021))
      g.post(corner(i,h,r),corner(i+1,h,r),.012,beam)
    }
    g.post(corner(i,1.01,1.11),corner(i,3.08,.813),.046,beam)
    g.face(i%2?0x903921:tile,corner(i,3.05,1.01),corner(i+1,3.05,1.01),p(0,3.95,0))
    g.post(corner(i,3.05,1.01),p(0,3.95,0),.023,0x82371f)
  }
  g.post(p(0,3.87,0),p(0,4.13,0),.031,beam)
  g.box(p(0,.335,1.059),[.433,.67,.073],beam,[0,.28,0])
  for(let i=0;i<7;i++){
    const a=i*Math.PI/7,b=(i+1)*Math.PI/7
    const arch=(t:number)=>p(.261*Math.cos(t),.65+.261*Math.sin(t),1.074)
    g.face(beam,arch(a),arch(b),p(0,.64,1.074))
    g.post(arch(a),arch(b),.055,0xd5b37a)
  }
  for(const s of [-1,1])g.post(p(s*.26,0,1.08),p(s*.26,.66,1.08),.055,0xd5b37a)
  g.box(p(.07,1.94,.918),[.36,.48,.058],beam,[-.13,.28,0])
  g.box(p(.07,1.94,.956),[.24,.34,.048],0x252122,[-.13,.28,0])
  const sails=new Geometry()
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    const bar=(u:number,v:number,w:number,h:number,depth:number,color:number)=>
      sails.box([u*Math.cos(a)-v*Math.sin(a),v*Math.cos(a)+u*Math.sin(a),depth],[w,h,.052],color,[0,0,a])
    bar(0,1.09,.087,2.24,0,beam)
    bar(.233,1.31,.411,1.68,-.034,canvas)
    bar(.451,1.31,.045,1.77,.012,wood)
    for(let j=0;j<=5;j++)bar(.228,.48+j*.334,.503,.04,.017,wood)
  }
  sails.post([0,0,-.62],[0,0,.153],.162,wood)
  sails.post([0,0,.15],[0,0,.224],.087,beam)
  const rotor=sails.build('Latticed linen sails',true)
  rotor.position.set(...p(0,3.26,1.275))
  rotor.rotation.order='YXZ'
  rotor.rotation.y=.28
  site.add(rotor)
  animate.push(t=>{rotor.rotation.z=phase-.388*t-.042*Math.sin(t*.83)})
}

function stream(site:Group,g:Geometry,animate:Motion[]){
  const course:Point[]=[[-3.84,4.78,-8.01],[-2.59,4.69,-7.34],[-1.14,4.63,-6.26],
    [.33,4.49,-4.92],[.81,3.51,-4.43],[2.31,3.37,-3.04],[3.29,3.29,-2.29],
    [3.71,1.85,-1.61],[4.86,1.74,-.37],[5.88,1.63,.93],[7.41,1.59,1.96],
    [7.82,1.53,3.36],[8.02,.045,3.96]]
  const edge=(i:number,s:number):Point=>{
    const [x,y,z]=course[i],prev=course[Math.max(0,i-1)],next=course[Math.min(i+1,course.length-1)]
    const a=Math.atan2(next[0]-prev[0],next[2]-prev[2])
    const w=.53+.13*Math.sin(i*2.51)+i*.012
    return [x+s*w*Math.cos(a),y,z-s*w*Math.sin(a)]
  }
  for(let i=1;i<course.length;i++){
    for(const side of [-1,1]){
      const a=edge(i-1,side),b=edge(i,side)
      g.face(i%2?0x5cafa9:0x67b8b1,a,b,course[i],course[i-1])
      g.face(0x387c7e,a,b,[b[0],.81,b[2]],[a[0],.81,a[2]])
      const count=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/.435)
      for(let j=0;j<count;j++){
        const f=j/count,r=.287+.091*Math.sin(i*4+j*2+side)
        g.rock([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f-.127,a[2]+(b[2]-a[2])*f],
          [r,r*1.27,r*1.32],ashlar[(i+j)%5],[.21,i,.1])
      }
    }
    if(course[i-1][1]-course[i][1]>.52){
      for(let j=-4;j<=4;j++){
        const p=edge(i-1,j*.217),q=edge(i,j*.217)
        g.post(p,q,.087,j%3?0x80d9d3:0xe3fcf6)
        g.rock(q,[.211,.147,.192],0xb5eee5)
      }
    }
  }
  for(let j=0;j<35;j++){
    const ripple=new Geometry()
    ripple.rock([0,0,0],[.091,.032,.047],0xf0ffef)
    const foam=ripple.build('Mill stream foam',false)
    site.add(foam)
    animate.push(t=>{
      const f=(t*.93+j*1.618)%(course.length-1),i=Math.floor(f)
      const a=edge(i,.67*Math.sin(j)),b=edge(i+1,.67*Math.sin(j))
      foam.position.set(a[0]+(b[0]-a[0])*(f-i),a[1]+.034+(b[1]-a[1])*(f-i),a[2]+(b[2]-a[2])*(f-i))
      foam.scale.setScalar(.61+.39*Math.sin(t*3+j))
    })
  }
  trail(g,[[-1.74,4.56,-5.01],[-.24,5.77,-7.08]],1.06,true)
  for(const s of [-1,1]){
    g.post([-1.74+s*.41,4.45,-5.01+s*.3],[-.24+s*.41,5.66,-7.08+s*.3],.068,beam)
  }
  for(let i=0;i<3;i++){
    const ripple=new Geometry()
    for(let j=0;j<12;j++){
      const arc=(k:number):Point=>[Math.cos(.18+k*.217),0,.71*Math.sin(.18+k*.217)]
      ripple.post(arc(j),arc(j+1),.023,0xc3f4ef)
    }
    const wake=ripple.build('Falls outlet',false)
    site.add(wake)
    animate.push((t,heightAt)=>{
      const f=(i/3+t*.59)%1
      const {x,z}=landmarks.mill.anchor
      wake.position.set(8.02,(heightAt?.(x-8.02,z-3.96)??0)+.043,3.96)
      wake.scale.set(.61+f*.98,Math.sin(f*Math.PI),.62+f*.96)
      wake.visible=f>.025&&f<.975
    })
  }
  const wheel=new Geometry()
  for(const s of [-1,1]){
    wheel.ring([0,0,s*.331],[1.058,1.058,.83],wood)
    for(let i=0;i<12;i++){
      const a=i*tau/12
      wheel.post([0,0,s*.331],[Math.cos(a),Math.sin(a),s*.331],.045,beam)
      if(s>0)wheel.box([1.07*Math.cos(a),1.07*Math.sin(a),0],[.232,.125,.762],oak,[0,0,a])
    }
  }
  wheel.post([0,0,-.83],[0,0,.81],.142,beam)
  const rotor=wheel.build('Paddle waterwheel',true)
  rotor.position.set(4.91,2.61,-.16)
  rotor.rotation.order='YXZ'
  rotor.rotation.y=-.72
  site.add(rotor)
  animate.push(t=>{rotor.rotation.z=-t*.91})
  const p=frame(4.91,2.61,-.16,-.72)
  for(const s of [-1,1]){
    for(const d of [-1,1])g.post(p(0,.06,s*.71),p(d*.52,-1.27,s*.71),.075,beam)
    g.post(p(-3.3,1.12,s*.32),p(-.39,.92,s*.32),.088,wood)
    g.post(p(-2.48,-.48,s*.32),p(-2.48,1.02,s*.32),.071,beam)
  }
  g.face(0x71c6c3,p(-3.3,1.14,-.265),p(-3.3,1.14,.265),p(-.39,.94,.265),p(-.39,.94,-.265))
}

function crops(g:Geometry){
  const random=randomSequence(43161)
  function bed(x:number,y:number,z:number,yaw:number,w:number,d:number,kind:'wheat'|'vine'|'corn'|'greens'|'roots'){
    const p=frame(x,y,z,yaw)
    const grain=kind==='wheat',grape=kind==='vine'
    const rows=Math.round(d/(grain ? .242 : grape ? .66 : .46))
    const count=Math.round(w/(grain ? .195 : .352))
    g.box(p(0,.031,0),[w,.067,d],0x86532e,[0,yaw,0])
    for(let j=0;j<rows;j++){
      const v=d*((j+.5)/rows-.5)
      g.box(p(0,.081,v),[w,.079,.157],0xa27146,[0,yaw,0])
      if(grape){
        for(const u of [-w*.5,0,w*.5])g.post(p(u,0,v),p(u,1.08,v),.048,wood)
        for(const h of [.41,.835])g.post(p(-w/2,h,v),p(w/2,h,v),.022,beam)
      }
      for(let i=0;i<count;i++){
        const u=w*((i+.5)/count-.5)+.046*random()
        if(grain){
          for(let k=0;k<3;k++){
            const a=u+.121*(random()-.5),b=v+.16*(random()-.5),h=.57+.23*random()
            const color=[0xd99e37,0xf4cf6d,0xe7b651,0xffdf8a][Math.floor(4*random())]
            g.post(p(a,.089,b),p(a+.038,h,b),.016,color)
            g.rock(p(a+.038,h,b),[.041,.146,.043],color,[0,0,-.13])
          }
        }else if(grape){
          g.post(p(u,.08,v),p(u,.76,v),.032,wood)
          for(const s of [-1,1]){
            g.rock(p(u,.69+.13*random(),v+s*.064),[.259,.227,.146],s<0?0x638831:0x83a138)
            g.rock(p(u,.54,v+s*.115),[.07,.133,.066],0x683b52)
          }
        }else{
          const h=kind==='corn' ? .68+random()*.21 : .24
          g.post(p(u,.07,v),p(u,h,v),.032,0x608335)
          for(let k=0;k<5;k++){
            const a=k*2.4+i
            g.rock(p(u+.097*Math.cos(a),h*.54+k*h*.105,v+.097*Math.sin(a)),[.077,.065,.151],kind==='corn'?0x91a63e:k%2?0x487e30:0x83a93d,[.53,a,0])
          }
          if(kind==='roots')g.rock(p(u,.166,v+.113),[.102,.096,.104],0xb53c22)
          if(kind==='corn')g.rock(p(u+.062,h*.72,v),[.056,.164,.058],0xfac047)
        }
      }
    }
  }
  bed(-6.63,fields,-1.56,-.41,2.92,1.41,'corn')
  bed(-3.64,fields,-.96,-.32,2.26,1.12,'wheat')
  bed(-1.41,fields,-2.21,.64,1.74,1.23,'greens')
  bed(.94,fields,.035,.61,3.79,1.62,'wheat')
  bed(3.11,hill,-6.03,.55,2.34,1.38,'wheat')
  bed(7.42,fields,-4.47,.69,3.62,3.08,'vine')
  bed(-.71,farm,4.99,.68,3.54,1.41,'greens')
  bed(.42,farm,3.59,.68,3.36,1.33,'roots')
}

function barrel(g:Geometry,x:number,z:number,y=farm){
  g.post([x,y,z],[x,y+.61,z],.238,oak)
  for(const h of [.08,.32,.53])g.post([x,y+h,z],[x,y+h+.042,z],.25,0x514235)
}

function crate(g:Geometry,x:number,y:number,z:number,produce=0){
  g.box([x,y+.181,z],[.54,.351,.471],wood,[0,-.47,0])
  const p=frame(x,y,z,-.47)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)g.box(p(0,.072+i*.131,s*.235),[.55,.103,.037],oak,[0,-.47,0])
    for(const d of [-1,1])g.box(p(s*.246,.2,d*.22),[.056,.413,.06],beam,[0,-.47,0])
  }
  if(produce)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    g.rock(p(.139*i,.379+.025*Math.cos(i+j),.128*j),[.087,.085,.08],produce)
}

function buildings(g:Geometry){
  function cottage(x:number,z:number,yaw:number,barn:boolean){
    const p=frame(x,farm,z,yaw),w=barn?1.21:1.74,d=barn?1.36:1.24,h=barn?1.56:1.68
    const box=(a:number,b:number,c:number,sx:number,sy:number,sz:number,color:number,pitch=0)=>
      g.box(p(a,b,c),[sx,sy,sz],color,[pitch,yaw,0])
    box(0,h/2,0,w*2,h,d*2,barn?0xad9778:0xffe2b1)
    box(0,.18,0,w*2+.11,.38,d*2+.11,0x918572)
    for(const s of [-1,1]){
      g.face(0xefd4a5,p(w*s,h,-d),p(w*s,h,d),p(w*s,h+1.16,0))
      box(w*s,1.91,0,.094,.56,.58,beam)
      box((w+.052)*s,1.92,0,.041,.37,.39,0x3e3126)
      for(const t of [-1,1])box(w*s,h/2,d*t,.131,h+.11,.14,beam)
      box(0,h,d*s,w*2+.24,.147,.13,beam)
      const pitch=Math.atan2(1.21,d+.19),length=Math.hypot(d+.19,1.21)
      for(let j=0;j<5;j++)for(let i=0;i<10;i++){
        const f=(j+.5)/5
        const tint=barn?[0x654936,0x543b2c,0x77563c]:[tile,0xc46944,0xa7452d,0xd0754c]
        box((w+.21)*(i-4.5)/5,h+1.17-f*1.21,s*(d+.19)*f,(w+.21)/5-.007,.117,length/5+.038,tint[(i*3+j+i*j)%tint.length],s*pitch)
      }
      for(const t of [-1,1])g.post(p((w+.19)*s,h+1.22,0),p((w+.19)*s,h-.04,(d+.19)*t),.067,beam)
    }
    g.post(p(-w-.26,h+1.18,0),p(w+.26,h+1.18,0),.081,barn?beam:tile)
    if(barn){
      box(w+.041,.74,0,.07,1.47,1.52,0x32261c)
      for(const s of [-1,1]){
        box(w+.11,.74,s*.999,.117,1.48,.743,wood)
        for(const t of [-1,1])g.post(p(w+.19,.09,s*.999+t*.32),p(w+.19,1.39,s*.999-t*.32),.041,beam)
        for(let i=-4;i<=4;i++)box(i*.265,.89,d*s,.285,1.17,.066,i%2?wood:oak)
      }
    }else{
      box(.24,.721,d+.071,.794,1.465,.137,beam)
      for(let i=-2;i<=2;i++)box(.24+i*.126,.68,d+.152,.119,1.342,.063,oak)
      for(let i=0;i<3;i++)box(.24,.159-i*.06,d+.269+i*.16,.986,.123,.226,ashlar[1])
      for(const u of [-1.03,1.21]){
        box(u,.984,d+.045,.644,.752,.104,beam)
        box(u,.984,d+.105,.492,.609,.053,0x423d32)
        box(u,1,d+.15,.049,.68,.06,oak)
        box(u,.988,d+.15,.54,.04,.063,oak)
        box(u,.59,d+.14,.77,.078,.24,oak)
      }
      box(-.61,2.18,.741,.812,.84,.69,0xf0cd93)
      box(-.61,2.24,1.102,.417,.431,.062,beam)
      for(const s of [-1,1])g.box(p(-.61+s*.247,2.67,.81),[.624,.107,.96],tile,[0,yaw,-s*.56])
      box(.91,2.53,-.27,.372,1.57,.436,0xb7a285)
      box(.91,3.29,-.27,.458,.152,.5,ashlar[2])
      box(.91,3.373,-.27,.262,.024,.302,beam)
      for(const s of [-1,1])g.post(p(-w-1.19,0,s*.96),p(-w-1.19,1.19,s*.96),.062,beam)
      for(let j=0;j<7;j++)g.box(p(-w-.65,1.29,j*.328-.98),[1.55,.091,.324],j%2?0x954a33:0x884331,[0,yaw,.264])
    }
  }
  cottage(-9.04,3.18,.58,false)
  cottage(-5.44,1.72,-.71,true)
  const shed=frame(2.94,farm,2.28,.55)
  for(const s of [-1,1]){
    for(const t of [-1,1])g.post(shed(.92*s,0,t*.64),shed(.92*s,1.16,t*.64),.059,beam)
    for(let i=-4;i<=4;i++)g.box(shed(.229*i,1.26,s*.42),[.216,.079,.996],i%2?wood:oak,[s*.449,.55,0])
    for(let i=-2;i<=2;i++)g.box(shed(s*.93,.497,.248*i),[.076,.981,.228],wood,[0,.55,0])
  }
  for(let i=-2;i<=2;i++)g.post(shed(i*.31,.19,-.52),shed(i*.31,.19,.83),.15,oak)
  for(const [x,z] of [[-6.17,3.21],[-6.68,3.72],[.67,2.55],[1.22,2.43]])barrel(g,x,z)
  for(const [x,z,color] of [[-8.91,4.88,0xd54024],[-9.54,5.14,0xe8b32c],[-8.47,6.32,0xe3b224],[-9,6.61,0xb1371e]])crate(g,x,farm,z,color)
  for(const [x,z,r] of [[-4.12,3.16,.619],[-5.15,3.94,.468],[4.47,2.29,.611],[3.84,3.38,.573],[-10.56,1.19,.884]]){
    for(let i=0;i<17;i++){
      const a=i*tau/17
      g.post([x+r*.76*Math.cos(a),farm,z+r*.76*Math.sin(a)],[x+.083*Math.cos(a),farm+1.52*r,z+.083*Math.sin(a)],r*.213,i%2?0xe1b247:0xd4a03a)
    }
    g.rock([x,farm+1.33*r,z],[.49*r,.448*r,.49*r],0xeabf5f)
  }
}

function horseCart(g:Geometry){
  const p=frame(-6.07,farm,6.62,.58)
  for(const s of [-1,1]){
    g.ring(p(-.79,.361,s*.45),[.361,.361,.451],beam,[0,.58,0])
    for(let i=0;i<10;i++)g.post(p(-.79,.361,s*.45),p(-.79+.35*Math.cos(i*tau/10),.361+.35*Math.sin(i*tau/10),s*.45),.016,oak)
    g.post(p(-.86,.467,s*.31),p(.91,.581,s*.31),.035,wood)
    for(let i=0;i<3;i++)g.box(p(-.87,.57+i*.111,s*.37),[1.17,.098,.064],oak,[0,.58,0])
    for(const d of [-1,1]){
      const leg=.61+d*.392,knee=leg+s*.081
      g.post(p(leg,.693,s*.133),p(knee,.31,s*.14),.065,0x854221)
      g.post(p(knee,.31,s*.14),p(knee+d*.042,.04,s*.14),.041,beam)
      g.post(p(knee+d*.042,.123,s*.14),p(knee+d*.042,.019,s*.14),.057,0x342821)
    }
    g.post(p(1.21,1.22,s*.06),p(1.19,1.395,s*.092),.032,beam)
    g.post(p(-.23,.76,s*.335),p(1.41,1.067,s*.119),.013,beam)
  }
  g.box(p(-.87,.633,0),[1.14,.324,.698],wood,[0,.58,0])
  g.box(p(-.92,.823,0),[.65,.217,.54],0xe6bb51,[0,.58,0])
  g.rock(p(.61,.707,0),[.583,.264,.21],0x864529,[0,.58,0])
  g.post(p(.94,.712,0),p(1.21,1.19,0),.139,0x98542e)
  g.post(p(.823,.824,0),p(1.14,1.268,0),.071,beam)
  g.rock(p(1.34,1.154,0),[.26,.153,.128],0x97502c,[0,.58,-.38])
  g.rock(p(1.52,1.061,0),[.108,.098,.11],0x4d3527)
  g.post(p(.116,.797,0),p(-.076,.348,0),.064,beam)
}

function planting(g:Geometry){
  const random=randomSequence(294)
  for(const [x,y,z,h] of [[-13.11,farm,3.57,2.53],[-12.06,farm,4.16,1.66],[-11.94,farm,2.37,3.41],
    [-.82,summit,-8.74,1.83],[4.57,hill,-7.46,2.36],[5.41,hill,-6.95,1.67],[6.27,fields,-6.76,2.42]]){
    g.post([x,y-.13,z],[x,y+h,z],.089,beam)
    for(let i=0;i<5;i++){
      const a=i*2.4
      const tip:Point=[x+.484*Math.cos(a),y+h+.729*Math.sin(i*5),z+.312*Math.sin(a)]
      g.post([x,y+h*.49,z],tip,.053,beam)
      g.rock(tip,[.563,.801,.536],[0x769634,0x99b440,0x5e7c2f,0x8eae39,0x54752c][i])
    }
  }
  for(const [x,z,h] of [[-11.01,2.17,2.21],[10.94,.17,2.41],[9.87,.74,1.42]]){
    const top:Point=[x+.251,farm+h,z]
    g.post([x,farm-.15,z],top,.08,wood)
    for(let i=0;i<10;i++){
      const a=i*2.4
      const leaf=(r:number,y:number,w=0):Point=>[top[0]+r*Math.cos(a)-w*Math.sin(a),top[1]+y,z+r*Math.sin(a)+w*Math.cos(a)]
      for(const s of [-1,1]){
        g.face(0x68802a,top,leaf(.491,.132),leaf(.49,.054,s*.151))
        g.face(0x87a434,leaf(.491,.132),leaf(.49,.054,s*.151),leaf(.978,-.547+.18*Math.cos(i)))
      }
    }
  }
  for(const [x,y,z,n] of [[-11.83,farm,4.59,11],[-10.28,farm,7.18,8],[-6.02,farm,9.65,8],
    [-2.12,farm,9.86,7],[.44,farm,7.48,6],[3.62,farm,5.21,8],[9.58,farm,1.42,17],
    [-7.4,hill,-4.13,4],[-4.51,hill,-2.61,5],[2.58,summit,-8.39,4],[6.92,fields,-2.71,5]]){
    for(let i=0;i<n;i++){
      const u=x+(random()-.5)*1.72,v=z+(random()-.5)*.83
      for(let k=0;k<5;k++){
        const a=k*tau/5
        g.face(k%2?0x6b8d2a:0x88a638,[u-.036,y-.018,v],[u+.036,y-.018,v],[u+.157*Math.cos(a),y+.104+random()*.22,v+.135*Math.sin(a)])
      }
      if(i%3===0){
        g.post([u,y,v],[u,y+.294,v],.013,0x628137)
        g.rock([u,y+.31,v],[.065,.055,.06],i%2?canvas:0xffbc21)
      }
    }
  }
  for(const [x,y,z] of [[-10.24,farm,7.22],[-11.92,farm,4.4],[5.15,farm,2.13],[-1.44,summit,-8.56]]){
    for(let j=0;j<8;j++)g.rock([x+random()*.96,y+.16,z+.39*random()],[.37,.427,.335],j%2?0x5b7b26:0x729131)
  }
}

function landing(site:Group,g:Geometry,bounds:Boundaries|undefined,animate:Motion[]){
  const origin=landmarks.mill.anchor
  const p=frame(1.03,1.12,9.53,.603)
  const block=(local:ReturnType<typeof frame>,w:number,d:number)=>{
    const ring=[local(-w,0,-d),local(w,0,-d),local(w,0,d),local(-w,0,d)]
    bounds?.outline(ring.map(([x,y,z]):Point=>[origin.x-x,y,origin.z-z]))
  }
  block(p,.992,2.07)
  for(let i=0;i<16;i++){
    const v=(i-7.5)*.26
    g.box(p(0,Math.max(0,-v-1)*.31,v),[1.98,.147,.253],[oak,0xb37d4b,0xa06b3f][i%3],[0,.603,0])
  }
  for(const s of [-1,1]){
    g.post(p(s*.771,-.21,-2),p(s*.771,-.21,2),.087,beam)
    for(const v of [-1.81,-.66,.56,1.92]){
      g.post(p(s*.949,-2.68,v),p(s*.949,.438,v),.086,beam)
      g.post(p(s*.949,.386,v),p(s*.949,.453,v),.094,oak)
    }
  }
  for(const v of [-.58,.06,1.22]){
    const [x,,z]=p(.55,0,v)
    crate(g,x,1.194,z)
  }
  barrel(g,.26,9.19,1.194)
  for(const v of [-.43,.31]){
    const start=p(.949,.34,1.92+v*.36)
    const end:Point=[3.03+.85*v,.52,11.71-.67*v]
    const bend:Point=[(start[0]+end[0])*.5,.72,(start[2]+end[2])*.5]
    g.post(start,bend,.018,0xc59859)
    g.post(bend,end,.018,0xc59859)
  }
  const hull=new Geometry(),x=3.03,z=12.15,yaw=.72
  const point=(i:number,s:number,h:number):Point=>{
    const f=i/14
    const width=.576*(.76+.24*h)*Math.sin(.38+2.71*f)**.615
    return [(f-.5)*3.7,.58*h+.16*(2*f-1)**4,s*width]
  }
  for(let i=1;i<=14;i++){
    for(const s of [-1,1]){
      for(const [a,b,color] of [[-.81,.26,beam],[.26,.6,wood],[.6,1,oak]]){
        hull.face(color,point(i-1,s,a),point(i,s,a),point(i,s,b),point(i-1,s,b))
      }
      hull.post(point(i-1,s,1),point(i,s,1),.057,beam)
    }
    hull.face(wood,point(i-1,-1,.36),point(i-1,1,.36),point(i,1,.36),point(i,-1,.36))
  }
  for(const i of [0,14])hull.face(wood,point(i,-1,-.78),point(i,1,-.78),point(i,1,1),point(i,-1,1))
  for(const u of [-.94,.29,.891]){
    hull.box([u,.539,0],[.576,.608,.56],oak)
    for(const s of [-1,1]){
      hull.box([u+s*.247,.548,0],[.052,.616,.594],wood)
      hull.post([u-.248,.248,s*.29],[u+.248,.805,s*.29],.031,wood)
    }
  }
  const boat=hull.build('Grain skiff',true)
  boat.position.set(x,0,z)
  boat.rotation.order='YXZ'
  boat.rotation.y=yaw
  site.add(boat)
  block(frame(x,0,z,yaw),1.85,.58)
  animate.push((t,heightAt)=>{
    boat.position.y=heightAt?.(origin.x-x,origin.z-z)??0
    boat.rotation.x=.049*Math.sin(1.41*t)
    boat.rotation.z=.03*Math.sin(1.76*t+.43)
  })
  const sign=frame(-3.86,farm,10.38,.328)
  for(const s of [-1,1])g.post(sign(s*.909,-.25,0),sign(s*.909,2.18,0),.101,beam)
  for(let i=0;i<4;i++)g.beveledBox(sign(0,.898+i*.313,0),[2.48,.31,.162],i%2?wood:0x905c31,[0,.328,0])
  const letters:typeof glyphs={...glyphs,
    W:[[0,1,.17,0,.35,.52,.55,0,.7,1]],I:[[.35,0,.35,1],[.12,0,.58,0],[.12,1,.58,1]],
    D:[[0,0,0,1,.47,1,.7,.79,.7,.22,.47,0,0,0]],L:[[0,1,0,0,.7,0]],
    G:[[.7,.82,.5,1,.15,1,0,.76,0,.18,.2,0,.7,0,.7,.47,.39,.47]],
  }
  for(const [row,word] of ['WINDMILL','RIDGE'].entries()){
    for(let i=0;i<word.length;i++)for(const stroke of letters[word[i]]??[]){
      const q=(j:number)=>sign((i-word.length/2+.15+stroke[j])*(row ? .329 : .273),1.47-row*.527+stroke[j+1]*.38,.102)
      for(let j=2;j<stroke.length;j+=2)g.post(q(j-2),q(j),.023,canvas)
    }
  }
}

export function windmillRidge(site:Group,g:Geometry,bounds:Boundaries|undefined,animate:Motion[]){
  site.rotation.y=Math.PI
  landscape(g)
  mill(site,g,animate,-3.96,hill,-4.49,.78)
  mill(site,g,animate,.94,summit,-7.94,.91)
  stream(site,g,animate)
  crops(g)
  buildings(g)
  planting(g)
  horseCart(g)
  fence(g,hill,[[-6.79,-4.75],[-6.71,-3.64],[-5.46,-2.84],[-3.52,-2.72],[-2.47,-3.27]])
  fence(g,summit,[[-.12,-6.71],[1.47,-6.81],[2.81,-7.64],[3.23,-8.83],[2.34,-9.52]])
  fence(g,farm,[[-11.62,3.82],[-11.51,5.28],[-9.31,7.1],[-8.11,6.56]])
  fence(g,farm,[[-7.33,5.98],[-6.72,5.53]])
  fence(g,farm,[[-5.77,4.93],[-3.16,3.16],[-3.64,1.97],[-4.54,1.75]])
  fence(g,farm,[[-3.31,5.02],[-2.06,6.13],[-.71,6.86]])
  fence(g,fields,[[-1.49,.52],[-.55,1.34],[.58,1.33]])
  trail(g,[[-8.25,farm,8.69],[-5.18,farm,6.24],[-3.86,farm,5.56],[-.33,farm,7.45],[.09,farm,8.16]],.963)
  trail(g,[[-7.43,farm,4.36],[-6.24,farm,5.02],[-5.18,farm,6.24],[-2.13,farm,2.73],[-2.31,farm,1.38],
    [-2.84,fields,.074],[-2.33,fields,-.533],[-.43,fields,-1.05],[.04,fields,-2.35],
    [-.93,hill,-3.76],[-2.31,hill,-4.01],[-3.61,hill,-3.39]],.834)
  trail(g,[[-2.31,hill,-4.01],[-1.69,hill,-5.1]],.733)
  trail(g,[[-.18,summit,-7.21],[1.18,summit,-6.92]],.641)
  landing(site,g,bounds,animate)
}
