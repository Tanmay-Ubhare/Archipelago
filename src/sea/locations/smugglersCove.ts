import { Color, ShapeUtils, Vector2, type Group } from 'three'
import { Geometry, type Point } from '../terrain/geometry'
import { rockCourses } from '../terrain/geology'
import type { Boundaries } from '../navigation/collisions'
import { landmarks } from '../world/geography'
import { glyphs } from './home/homeVillage'

const oak=0x795034, beam=0x503421, cord=0xc49762, gold=0xe1ac49, ink=0x251e20
const timber=[0xab7142,0x956039,0xb9814c,0x94623d,0xca925b]
const stone=[0x675b50,0x827263,0x776657,0x95816a,0x574e46]
const tau=2*Math.PI
type Motion=(time:number,heightAt?:(x:number,z:number)=>number)=>void

// Irregular rock courses taper to a grassy shelf with a level walking surface.
function bluff(g:Geometry,x:number,z:number,w:number,d:number,h:number){
  const count=39
  const profiles=Array.from({length:count},(_,i)=>{
    const a=i*tau/count
    // Keep the submerged base and turf edge on the authored bluff perimeter.
    const edge=(phase:number,factor:number,y:number):Point=>{
      const corner=(index:number):Point=>{
        const theta=index*tau/13
        const r=factor*(1+.082*Math.sin(5*theta+x+phase))
        return [x+w*r*Math.cos(theta),y,z+d*r*Math.sin(theta)]
      }
      const u=corner(Math.floor(i/3)),v=corner(Math.floor(i/3)+1),t=i%3/3
      return [u[0]+(v[0]-u[0])*t,y,u[2]+(v[2]-u[2])*t]
    }
    const fracture=Math.sin(5*a+x)
    const fissure=.09*Math.pow(.5+.5*Math.cos(7*a+x*.38),6)
    const lean=.24*Math.cos(3*a+z)+.17*Math.sin(5*a+x)
    const layer=(r:number,y:number):Point=>[x+w*r*Math.cos(a),y,z+d*r*Math.sin(a)]
    return [edge(0,1,-1),edge(.36,.97,.24),layer(.94+.038*fracture-fissure,h*.24+lean),
      layer(.89+.052*fracture-fissure,h*.42+lean),layer(.94+.052*fracture-fissure,h*.48+lean),
      layer(.91+.046*fracture-fissure,h*.72+lean),layer(.93+.05*fracture-fissure*.5,h-.45),edge(3,.89,h)]
  })
  rockCourses(g,profiles,[0x514b42,0x585045,0x6b6253,0x62584a,0x7f7361,0x766958,0x827761,0x7c7e45])
  for(let i=0;i<count;i++){
    g.face(0x8da043,profiles[i][7],profiles[(i+1)%count][7],[x,h,z])
  }
}

function hollow(g:Geometry,x:number,y:number,z:number,w:number,h:number){
  const arch=(i:number,r:number,depth:number):Point=>{
    const a=i*Math.PI/9
    return [x+w*Math.cos(a)*r,y+h*Math.sin(a)*r,z+depth]
  }
  for(let i=0;i<9;i++){
    g.face(0x80735f,arch(i,1,0),arch(i+1,1,0),arch(i+1,1.36,-.67),arch(i,1.36,-.67))
    g.face(0x493b31,arch(i,1,0),arch(i+1,1,0),arch(i+1,.83,-.74),arch(i,.83,-.74))
    g.face(0x211c1b,arch(i,.83,-.74),arch(i+1,.83,-.74),[x,y,z-.74])
  }
}

function skull(g:Geometry){
  // Triangulate the face around three open sockets, then bevel their inner walls.
  const outline=[[-3.22,.4],[-2.86,1.52],[-1.83,2.35],[-.5,2.68],[1,2.56],[2.32,1.98],
    [3.06,1.02],[3.22,-.28],[2.6,-1.13],[1.62,-1.45],[1.3,-2.22],[-1.31,-2.22],
    [-1.72,-1.46],[-2.62,-1.22],[-3.11,-.64]].map(([x,y])=>new Vector2(x,y))
  const holes=[-1,1].map(s=>Array.from({length:9},(_,i)=>{
    const a=i*tau/9
    return new Vector2(s*1.36+1.04*Math.cos(a),.12+.71*Math.sin(a)+s*.14*Math.cos(a))
  }))
  holes.push([[0,-.39],[.41,-1.36],[.28,-1.55],[0,-1.4],[-.39,-1.55],[-.42,-1.26]].map(([x,y])=>new Vector2(x,y)))
  const front=(p:Vector2,d=0):Point=>[-3.05+p.x,8.46+p.y,-6.97-.102*p.x*p.x-.136*p.y*p.y+d]
  let triangles=ShapeUtils.triangulateShape(outline,holes)
  const points=[...outline,...holes.flat()]
  let offset=0
  let rims=[outline,...holes].map(ring=>{
    const indices=ring.map((_,i)=>offset+i)
    offset+=ring.length
    return indices
  })
  // Subdivide the curved mask and its bevel edges together so the sockets
  // stay open and the face stays continuous all the way to each rim.
  for(let pass=0;pass<2;pass++){
    const edges=new Map<string,number>()
    const midpoint=(a:number,b:number)=>{
      const key=a<b?`${a},${b}`:`${b},${a}`
      const existing=edges.get(key)
      if(existing!==undefined)return existing
      const index=points.length
      points.push(points[a].clone().lerp(points[b],.5))
      edges.set(key,index)
      return index
    }
    triangles=triangles.flatMap(([a,b,c])=>{
      const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a)
      return [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]]
    })
    rims=rims.map(ring=>ring.flatMap((index,i)=>[index,midpoint(index,ring[(i+1)%ring.length])]))
  }
  const tint=new Color(0xa4937d)
  g.surface(points.map(p=>front(p)),points.map(({x,y})=>tint.clone().multiplyScalar(
    1+.058*Math.sin(y*2.7+x*.38)+.039*Math.cos(x*1.8-y*.6),
  )),triangles.flat())
  rims.forEach((indices,index)=>{
    const ring=indices.map(i=>points[i]),outer=index===0
    const center=ring.reduce((sum,p)=>sum.add(p),new Vector2()).divideScalar(ring.length)
    const back=(p:Vector2)=>front(p.clone().lerp(center,outer?-.04:.22),outer?-3.1:-.59)
    ring.forEach((p,i)=>{
      const q=ring[(i+1)%ring.length]
      g.face(outer?0x796c5e:0x4b4035,front(p),front(q),back(q),back(p))
      g.face(outer?stone[1]:0x211d1c,back(p),back(q),back(center))
    })
  })
  for(let i=-2;i<=2;i++)g.beveledBox([-3.05+i*.52,6.09,-7.47+i*i*-.052],[.46,1.14-.13*Math.abs(i),.83],0xa18a6f,[.16,0,i*.075])
}

function grove(g:Geometry,x:number,y:number,z:number,h:number,palm=false){
  const top:Point=[x+.45*Math.sin(x),y+h,z+.42]
  g.post([x,y-.25,z],top,palm ? .126:.19,beam)
  for(let i=0;i<(palm?10:5);i++){
    const a=i*2.4+x,c=Math.cos(a),s=Math.sin(a)
    const p=(r:number,v:number,w=0):Point=>[top[0]+r*c-s*w,top[1]+v,top[2]+r*s+c*w]
    if(palm){
      const tip=p(1.7,-.52+.32*Math.sin(i))
      for(const side of [-1,1]){
        g.face(side>0?0x83a83f:0x668a30,top,p(.79,.38),p(.82,.19,side*.31))
        g.face(side>0?0x9bb945:0x729037,p(.79,.38),tip,p(.82,.19,side*.31))
      }
    }else{
      const branch=p(.83,.5*Math.sin(i))
      g.post(p(0,-1.27),branch,.11,beam)
      g.rock(branch,[.99,.94,.93],[0x50752b,0x91ae38,0x668831][i%3])
    }
  }
}

function landscape(g:Geometry,site:Group,animate:Motion[]){
  bluff(g,-13,0,5,5,5.12)
  bluff(g,-7,-9,4.6,3.45,7.17)
  bluff(g,-2,-12,5.6,3.8,8.36)
  bluff(g,4.72,-9.75,4.29,3.04,5.05)
  bluff(g,13.48,1.88,4.1,4.07,5.12)
  hollow(g,-12.4,5.1,2.13,1.18,1.61)
  g.rock([-12.42,5.46,.22],[1.97,1.83,1.21],stone[1])
  hollow(g,12.22,-.18,6.03,1.56,2.76)
  hollow(g,-.92,.62,-6.93,4.29,5.53)
  skull(g)
  for(const [x,z,y,h] of [[-16,.2,5.12,2.6],[-14,-1.5,5.12,3.31],[-9,-8,7.17,1.89],[.32,-11,8.36,2.6],[1.62,-10.54,8.36,1.89],[15.28,1.36,5.12,2.51]])grove(g,x,y,z,h)
  for(const [x,z,y,h] of [[-15,1,5.12,2],[-7.91,-8,7.17,3.46],[-6.75,-7.64,7.17,2],[3,-11,8.36,2.12],[14.81,3,5.12,2.05],[-8.69,9.48,.58,3.4],[-7.67,8.54,.59,4.2]])grove(g,x,y,z,h,true)
  for(const [x,y,z] of [[-11,5.1,3.63],[-7,7.14,-6.37],[2.45,8.35,-9.24],[5.7,5.05,-7.32],[13.66,5.11,5.27],[-8,.68,9.78],[-14,5.12,2.6]]){
    for(let i=0;i<14;i++){
      const a=i*2.4
      g.rock([x+.8*Math.sin(a),y+.11,z+.5*Math.cos(a)],[.15,.14,.55],i%2?0x53782a:0x84983d,[.46,a,0])
      if(y>1)g.rock([x+.22*Math.sin(i),y-i*.118,z+.42],[.18,.21,.13],i%2?0x57792f:0x748c38)
    }
  }
  for(const [x,z,r] of [[-9.1,8.66,1.45],[-7.15,8,1.16],[-.92,11.46,.91],[9,-4,.72],[10.25,6.5,.67],[12,5.38,.99],[-9.39,-5,2],[-10.92,-5.43,2.22]]){
    g.rock([x,.23,z],[r,1.22*r,.92*r],stone[Math.floor(r*4)%5])
  }
  // Coral clusters sit below the shallows beside the sign beach.
  for(const [x,z] of [[.89,11.31],[2.29,13.34],[.3,14.47]]){
    g.rock([x,-.55,z],[.73,.32,.59],0x69877b)
    for(let i=0;i<9;i++){
      const a=i*2.4
      const tip:Point=[x+.32*Math.cos(a),-.09+.054*Math.sin(3*a),z+.26*Math.sin(a)]
      const tint=i%2?0xe78376:0xc56769
      g.post([x,-.36,z],tip,.044,tint)
      g.post(tip,[tip[0]+.073,tip[1]+.085,tip[2]],.025,tint)
    }
  }
  // The pool feeds the narrow lip above the falling water.
  g.rock([-9.62,2.28,-5.4],[2.73,3.11,2.87],stone[1])
  for(let i=0;i<13;i++){
    const x=-10.22+i*.127,z=-2.35+.12*Math.cos(4*i)
    g.post([x,5.24,z-2.2],[x,5.02,z],.136,0x73cbd0)
    g.post([x,5.02,z],[x,.03,z+.65],.114,i%3?0x89d5db:0xc6f4e9)
    g.rock([x,.16,z+.77+.32*Math.sin(i)],[.36,.28,.46],0xcdf5f2)
    const streak=new Geometry()
    streak.post([0,0,0],[0,.74,-.1],.043,0xe2ffff)
    const spray=streak.build('Waterfall spray',false)
    site.add(spray)
    animate.push(t=>{
      const phase=(t*1.24+i*.38)%1
      spray.position.set(x,4.25-4.22*phase,z+.25+.57*phase)
    })
  }
}

function bridge(g:Geometry,a:Point,b:Point,sag:number){
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)
  const n=Math.ceil(length/.38)
  const p=(t:number,s=0,y=0):Point=>[a[0]+dx*t-s*dz/length,a[1]+(b[1]-a[1])*t-4*t*(1-t)*sag+y,a[2]+dz*t+s*dx/length]
  for(let i=0;i<n;i++){
    const t=i/n,u=(i+1)/n
    g.box(p((t+u)/2),[length/n-.01,.12,1.24],timber[i%5],[0,-Math.atan2(dz,dx),Math.atan2(p(u)[1]-p(t)[1],length/n)])
    for(const s of [-.59,.59]){
      const pole=i%5===0
      g.post(p(t,s),p(t,s,pole?1.02:.87),pole ? .067:.022,pole?beam:cord)
      for(const y of [-.054,.87])g.post(p(t,s,y),p(u,s,y),.037,cord)
      if(i===n-1)g.post(p(1,s),p(1,s,1.02),.075,beam)
    }
  }
}

function chest(g:Geometry,x:number,y:number,z:number){
  g.beveledBox([x,y+.28,z],[1.12,.56,.74],oak)
  g.post([x-.56,y+.55,z],[x+.56,y+.55,z],.36,beam)
  for(const s of [-1,1]){
    const u=x+s*.38
    g.post([u-.047,y+.55,z],[u+.047,y+.55,z],.39,gold)
    g.box([u,y+.27,z],[.094,.54,.79],gold)
  }
  g.box([x,y+.54,z+.39],[.23,.2,.074],gold)
}

function barrel(g:Geometry,x:number,y:number,z:number){
  g.post([x,y,z],[x,y+.94,z],.38,oak)
  for(const h of [.14,.46,.79])g.post([x,y+h,z],[x,y+h+.065,z],.401,ink)
}

function crew(g:Geometry,x:number,y:number,z:number){
  for(const s of [-1,1]){
    g.post([x+s*.116,y,z],[x+s*.09,y+.5,z],.082,ink)
    g.post([x+s*.19,y+.84,z],[x+s*.14,y+.57,z+.21],.072,0xc88a57)
  }
  g.post([x,y+.42,z],[x,y+.92,z],.19,0x394043)
  g.rock([x,y+1.08,z],[.17,.23,.17],0xb87b4e)
  g.post([x,y+1.21,z],[x,y+1.29,z],.28,ink)
  g.post([x,y+1.26,z],[x,y+1.39,z],.176,beam)
}

function timberwork(g:Geometry){
  function floor(x:number,y:number,z:number,w:number,d:number,base:number){
    const n=Math.ceil(d/.29)
    for(let i=0;i<n;i++)g.box([x,y-.084,z-d/2+(i+.5)*d/n],[w,.17,d/n-.015],timber[i%5])
    for(const s of [-1,1]){
      const u=x+s*(w/2-.13)
      g.box([u,y-.24,z],[.2,.21,d],beam)
      for(let i=0;i<=Math.ceil(d/2);i++){
        const v=z+(d-.28)*(i/Math.ceil(d/2)-.5)
        g.post([u,base,v],[u,y+.49,v],.104,beam)
        g.post([u,y+.34,v],[u,y+.41,v],.118,cord)
      }
    }
  }
  function roof(x:number,y:number,z:number){
    for(const s of [-1,1]){
      g.face(oak,[x-1.11,y,z+s*.97],[x+1.11,y,z+s*.97],[x,y+.78,z+s*.97])
      for(let i=0;i<10;i++)g.box([x+s*.65,y+.32,z+.257*(i-4.5)],[1.61,.121,.25],timber[(i+2)%5],[0,0,-s*.6])
    }
    g.post([x,y+.82,z-1.36],[x,y+.82,z+1.36],.084,beam)
  }
  function ladder(x:number,z:number,y:number,h:number){
    for(const s of [-1,1])g.post([x+s*.31,y,z+.48],[x+s*.31,y+h+.25,z],.057,oak)
    for(let i=0;i<h/.31;i++){
      const v=z+.48*(1-i*.31/(h+.25))
      g.post([x-.33,y+i*.31,v],[x+.33,y+i*.31,v],.044,timber[2])
    }
  }
  for(const [x,y,z] of [[-5.05,4.91,-3.28],[-4.38,1.06,-.46]]){
    floor(x,y,z,4.37,3.68,-.8)
    for(let i=-5;i<=5;i++)g.box([x+i*.199,y+.89,z],[.194,1.78,1.94],timber[(i+7)%5])
    for(const s of [-1,1])g.box([x+s*1.11,y+.87,z],[.1,1.75,2],beam)
    g.box([x-.37,y+.73,z+1],[.73,1.46,.08],ink)
    g.box([x+.59,y+1,z+1],[.56,.54,.08],ink)
    g.box([x+.59,y+.7,z+1.1],[.72,.087,.24],beam)
    roof(x,y+1.78,z)
  }
  floor(-2.92,1.06,2.07,1.61,5.57,-.74)
  floor(-1.31,1.06,4.24,2.76,1.53,-.74)
  ladder(-3.25,-1.31,1.06,3.85)
  bridge(g,[-10.65,5.12,2.58],[-7.18,4.91,-1.98],.76)
  bridge(g,[-2.98,4.91,-3.35],[2.05,5.05,-8.02],.78)
  bridge(g,[6.68,5.05,-7.68],[11.69,5.12,-.52],1.03)
  for(const [x,y,z] of [[6,5.05,-9.21],[12.74,5.12,1.55]]){
    floor(x,y+2.78,z,2.21,2.08,y-.26)
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        const u=x+s*.95
        g.post([u,y,z+t*.9],[u,y+4.61,z+t*.9],.092,beam)
        g.post([u,y+.14,z+t*.9],[x-s*.95,y+2.52,z+t*.9],.075,oak)
      }
      for(let i=-5;i<=5;i++){
        g.box([x+i*.19,y+3.11,z+s*.96],[.183,.69,.1],timber[(i+5)%5])
        g.box([x+s*.99,y+3.11,z+i*.19],[.1,.69,.184],oak)
      }
    }
    ladder(x+.45,z+1.08,y,2.79)
    crew(g,x,y+2.78,z+.47)
    if(x>10)roof(x,y+4.51,z)
    else for(let i=-4;i<=4;i++)g.box([x+i*.275,y+4.56,z],[.267,.13,2.43],timber[(i+4)%5])
  }
  crew(g,-4.27,1.06,.92)
  crew(g,-.46,1.06,4.25)
  for(const [x,y,z] of [[12.56,5.12,3.04],[13.34,5.12,3.17],[13.93,5.12,2.61],[.53,8.36,-9.75],[-8.48,7.17,-6.96]]){
    g.box([x,y+.35,z],[.71,.7,.68],oak)
    for(const s of [-1,1]){
      g.box([x+s*.31,y+.35,z],[.084,.73,.74],timber[2])
      g.box([x,y+.35+s*.29,z+.35],[.65,.092,.063],timber[0])
    }
    g.post([x-.26,y+.1,z+.37],[x+.26,y+.6,z+.37],.043,timber[2])
  }
  for(const [x,y,z,width] of [[2.46,6.44,-8.87,2.58],[-2.91,3.47,-5.51,2.19]]){
    for(const u of [x,x+width])g.post([u,y-2.84,z],[u,y+.12,z],.066,beam)
    const cloth=(t:number,s:number):Point=>{
      const curve=4*t*(1-t)
      return [x+width*t,y-curve*(s===0 ? .89:.63),z+s*.42*curve]
    }
    for(let i=0;i<12;i++)for(const s of [-1,1]){
      const a=i/12,b=(i+1)/12
      g.face(s<0?0xad8965:0xddbe93,cloth(a,0),cloth(b,0),cloth(b,s),cloth(a,s))
      g.post(cloth(a,s),cloth(b,s),.022,cord)
    }
  }
  for(const [x,y,z] of [[-12.35,5.12,2.7],[3.85,5.05,-7.71],[1.25,.73,-5.72],[-8.66,.73,10.09],[1.22,8.36,-9.81]])chest(g,x,y,z)
  for(const [x,y,z] of [[-5.96,1.06,.73],[-5.39,1.06,1.08],[-2.57,1.06,-.47],[3,5.05,-8.1],[11.41,5.12,2.3],[14.26,5.12,.56],[-.34,.73,-6]])barrel(g,x,y,z)
  for(const [x,y,z] of [[-11.37,5.12,2.42],[-7.05,4.91,-2.77],[6.98,5.05,-8.55],[-2.1,.73,-5.15],[1.98,.73,-5.07]]){
    g.post([x,y,z],[x,y+1.78,z],.046,beam)
    g.post([x,y+1.74,z],[x+.43,y+1.74,z],.044,oak)
    g.post([x+.4,y+1.17,z],[x+.4,y+1.73,z],.032,ink)
    g.box([x+.4,y+1.33,z],[.22,.33,.22],0xffda71)
    for(const h of [1.14,1.52])g.box([x+.4,y+h,z],[.28,.069,.28],beam)
  }
  flag(g,12.74,10.36,1.55)
}

function flag(g:Geometry,x:number,y:number,z:number){
  g.post([x,y,z],[x,y+1.87,z],.046,beam)
  g.face(ink,[x,y+1.7,z],[x+.87,y+1.47,z+.14],[x+.87,y+.77,z+.14],[x,y+.94,z])
  for(let i=0;i<4;i++)g.face(0x302c29,[x+.87,y+.77+i*.17,z+.14],[x+1.51-.11*(i%2),y+.71+i*.19,z],[x+.87,y+.95+i*.17,z+.14])
}

function vessels(site:Group,bounds:Boundaries|undefined,animate:Motion[]){
  const anchor=landmarks.cove.anchor
  for(const [x,z,length,width,yaw] of [[4.51,-1.26,7.45,2.59,.61],[-5.49,2.49,2.61,.94,-.36],[-4.65,4.36,2.48,.89,-.97],[5.65,7.48,3.16,1.08,.62]]){
    const g=new Geometry(),ship=length>5,h=ship?1.29:.43
    const point=(i:number,s:number,t:number):Point=>{
      const f=i/16
      const r=Math.pow(Math.sin(.45+f*(Math.PI-.51)),.62)
      return [(f-.5)*length,h*t+(ship ? .53:.17)*Math.pow(2*f-1,4),s*r*width*(.26+.24*t)]
    }
    const hull:Point[]=[]
    for(const s of [-1,1]){
      for(let i=0;i<=16;i++){
        const [u,,v]=point(i,s,1)
        const p:Point=[anchor.x+z+v*Math.cos(yaw)+u*Math.sin(yaw),0,anchor.z-x-u*Math.cos(yaw)+v*Math.sin(yaw)]
        if(s<0)hull.push(p)
        else hull.unshift(p)
        if(!i)continue
        for(const [a,b,c] of [[-.84,.21,beam],[.21,.31,ink],[.31,.73,oak],[.73,.83,beam],[.83,1,timber[1]]]){
          g.face(c,point(i-1,s,a),point(i,s,a),point(i,s,b),point(i-1,s,b))
        }
        g.post(point(i-1,s,1),point(i,s,1),ship ? .073:.044,timber[3])
        const level=ship ? .93:.26
        if(s>0)g.face(timber[i%5],point(i-1,-1,level),point(i,-1,level),point(i,1,level),point(i-1,1,level))
        if(ship&&i%2===0&&i>3&&i<14)g.box(point(i,s,.54),[.26,.23,.16],ink)
      }
    }
    for(const i of [0,16])g.face(beam,point(i,-1,1),point(i,1,1),point(i,1,-.8),point(i,-1,-.8))
    bounds?.outline(hull,.09)
    if(ship){
      g.box([-2.54,1.73,0],[1.96,1.05,1.84],beam)
      for(let i=0;i<8;i++)g.box([-3.46+i*.253,2.29,0],[.24,.14,2.12],timber[i%5])
      for(const s of [-1,1]){
        for(let i=0;i<4;i++){
          g.box([-3.25+i*.46,1.88,s*.937],[.34,.41,.08],gold)
          g.box([-3.25+i*.46,1.88,s*.986],[.27,.33,.06],ink)
        }
        g.post([-3.41,2.62,s*.96],[-1.62,2.62,s*.96],.049,oak)
        for(let i=0;i<=6;i++)g.post([-3.4+i*.29,2.29,s*.96],[-3.4+i*.29,2.62,s*.96],.04,beam)
      }
      g.post([2.86,1.46,0],[4.88,2.25,0],.083,oak)
      g.box([4.62,1.93,0],[.19,.35,.19],0xffd879)
      g.post([4.62,1.93,0],[4.62,2.21,0],.034,beam)
      for(const [u,top] of [[-.77,6.92],[1.61,5.52]]){
        g.post([u,1.13,0],[u,top,0],.084,beam)
        const head:Point=[u,top,0]
        for(const s of [-1,1]){
          g.post(head,[u-.97,1.32,s*1.17],.022,cord)
          for(let j=0;j<4;j++)g.post([u,top-.98,0],[u-.82+j*.24,1.28,s*1.19],.017,cord)
          for(let j=1;j<=11;j++){
            const t=j/12
            g.post([u-.82*t,top-.98+(2.26-top)*t,s*1.19*t],[u-.1*t,top-.98+(2.26-top)*t,s*1.19*t],.015,cord)
          }
        }
        g.post(head,u<0?[-3.49,2.61,0]:[4.82,2.22,0],.022,cord)
        for(const height of (u<0?[5.96,4.11]:[4.39])){
          const span=height>5?1.24:1.66
          g.post([u-.66,height,-span],[u+.66,height,span],.056,oak)
          const sail=(i:number,j:number):Point=>{
            const t=i/8,v=j/6,r=(2*t-1)*span
            return [u+.4*r+.38*Math.sin(v*Math.PI),height-v*(u<0 ? .12+.31*Math.sin(Math.PI*t):1.65+.15*Math.sin(Math.PI*t)),r]
          }
          for(let i=0;i<8;i++)for(let j=0;j<6;j++)g.face(i%2?0xffebbd:0xdbc59a,sail(i,j),sail(i+1,j),sail(i+1,j+1),sail(i,j+1))
        }
      }
      g.post([-.77,6.91,0],[1.61,5.52,0],.023,cord)
      g.post([-.77,4.94,0],[-.77,5.41,0],.37,oak)
      g.ring([-.77,5.43,0],[.39,.39,.43],cord,[Math.PI/2,0,0])
      flag(g,-.77,6.22,0)
    }else{
      for(const u of [-.27,0,.24])g.box([u*length,.32,0],[.23,.062,width*.81],timber[2])
      if(x>0)for(const u of [-.35,.45])g.beveledBox([u,.49,0],[.61,.61,.62],timber[0])
      for(const s of [-1,1]){
        g.post([-.32,.56,0],[.51,.07,s*1.52],.035,oak)
        g.box([.48,.07,s*1.49],[.19,.05,.43],timber[1],[0,s*.48,0])
      }
    }
    const boat=g.build(ship?'Two-masted brig':'Cove tender',true)
    boat.position.set(x,0,z)
    boat.rotation.y=-yaw
    site.add(boat)
    animate.push((t,heightAt)=>{
      boat.position.y=heightAt?.(anchor.x+z,anchor.z-x)??0
      boat.rotation.x=.031*Math.sin(t*1.41+x)
    })
  }
}

function beachSign(g:Geometry){
  const x=-4.59,z=12.06
  for(const s of [-1,1])g.post([x+1.24*s,0,z],[x+1.24*s,3.33,z],.124,beam)
  for(let i=0;i<4;i++)g.beveledBox([x,1.91+i*.38,z],[3.54,.381,.18],i%2?oak:0x895733,[0,0,.012])
  const alphabet:typeof glyphs={...glyphs,
    S:[[.67,.89,.52,1,.15,1,0,.8,.1,.59,.59,.44,.7,.21,.53,0,.17,0,0,.12]],
    G:[[.68,.88,.5,1,.16,1,0,.77,0,.22,.16,0,.69,0,.69,.48,.39,.48]],
    L:[[0,1,0,0,.68,0]],"'":[[.42,1,.29,.73]],
    C:[[.69,.83,.51,1,.18,1,0,.77,0,.22,.18,0,.51,0,.69,.16]],
    O:[[.18,1,0,.77,0,.22,.18,0,.52,0,.7,.22,.7,.77,.52,1,.18,1]],V:[[0,1,.35,0,.7,1]],
  }
  for(const [row,word] of ["SMUGGLER'S","COVE"].entries()){
    for(let i=0;i<word.length;i++)for(const stroke of alphabet[word[i]]??[]){
      const p=(j:number):Point=>[x+(i-word.length/2+.15+stroke[j])*(row ? .46:.312),2.57-row*.64+stroke[j+1]*.46,z+.109]
      for(let j=2;j<stroke.length;j+=2)g.post(p(j-2),p(j),.022,0xffebbd)
    }
  }
}

export function smugglersCove(site:Group,g:Geometry,bounds:Boundaries|undefined,animate:Motion[]){
  site.rotation.y=Math.PI/2
  landscape(g,site,animate)
  timberwork(g)
  vessels(site,bounds,animate)
  beachSign(g)
  const {x,z}=landmarks.cove.anchor
  for(const [left,back,right,front] of [[-6.58,-4,-2.16,1.38],[-3.73,1.38,-2.1,4.86],[-2.68,3.46,.08,5.02]]){
    bounds?.rectangle(x+back,z-right,x+front,z-left)
  }
  for(const [u,v,r] of [[9,-4,.72],[10.25,6.5,.67],[12,5.38,.99],[-.92,11.46,.91],[-9.5,-2,.92],[-13,0,4.6],[13.48,1.88,3.94]])bounds?.circle(x+v,z-u,r)
}
