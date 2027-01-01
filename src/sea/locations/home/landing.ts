import { Geometry, type Point } from '../../terrain/geometry'

const oak=0x72432b, ochre=0xe5a349, stone=0xf4d6a2, brass=0xc88e42
function lamp(g:Geometry,x:number,y:number,z:number){
  g.post([x,y,z],[x,y+.42,z],.13,0xffce72)
  for(const h of [y,y+.42])g.post([x,h-.05,z],[x,h+.05,z],.18,0x493527)
  for(const d of [-.115,.115])g.post([x+.078,y,z+d],[x+.078,y+.42,z+d],.015,oak)
  g.rock([x,y+.49,z],[.16,.11,.16],brass)
}
export function landing(g:Geometry){
  // A pair of square piers and a keyed, vaulted opening at the head of the steps.
  const x=-11.62
  for(const s of [-1,1]){
    const z=s*1.83
    g.beveledBox([x,4.02,z],[.76,3.38,1.17],ochre)
    for(const y of [2.51,5.63])g.beveledBox([x,y,z],[.93,.21,1.31],stone)
    for(let i=0;i<5;i++)g.beveledBox([x+.05,2.64+i*.38,s*1.24],[.84,.36,.24],stone)
    lamp(g,x+.54,4.32,z)
    g.post([x+.32,4.5,z],[x+.54,4.5,z],.04,oak)
    // Clay barrel courses over the gate.
    g.box([x,6.51,1.26*s],[1.45,.19,2.71],oak,[s*.25,0,0])
    for(let i=0;i<9;i++)g.post([x-.68+i*.17,6.94,0],[x-.68+i*.17,6.29,2.58*s],.117,i%3?0xc95530:0xda733d)
  }
  for(let i=0;i<19;i++){
    const a=(i+.5)*Math.PI/19
    g.beveledBox([x,4.35+1.22*Math.sin(a),1.22*Math.cos(a)],[.91,.19,.27],stone,[-a,0,0])
    const y=4.35+Math.sqrt(1.29**2-((i-9)*.13)**2)
    g.box([x,(6.31+y)/2,(i-9)*.13],[.76,6.31-y,.134],ochre)
  }
  g.box([x,6,0],[.76,.64,4.7],ochre)
  g.face(ochre,[x+.38,6.28,-2.32],[x+.38,6.82,0],[x+.38,6.28,2.32])
  g.post([x,5.51,0],[x,5.21,0],.043,oak)
  // Well and windlass behind the opening.
  for(let j=0;j<5;j++)for(let i=0;i<12;i++){
    const a=(i+j*.5)*Math.PI/6
    g.beveledBox([-16.6+.69*Math.sin(a),2.19+j*.21,.69*Math.cos(a)],[.368,.2,.23],j%2?0xc69f7b:0xbb8d62,[0,a,0])
  }
  for(const s of [-1,1])g.box([-16.6,3.49,s*.68],[.12,1.91,.12],oak)
  g.post([-16.6,4.26,-.83],[-16.6,4.26,.83],.095,oak)
  g.post([-16.6,4.26,0],[-16.6,2.55,0],.02,brass)
  // The mooring pontoon sits outside the turning circle.
  for(let i=0;i<26;i++)g.beveledBox([9,.87,-1.7+i*.28],[2.54,.17,.27],i%3?0xad7747:0xc58b56)
  for(const u of [7.91,10.09]){
    g.box([u,.62,1.8],[.22,.35,7.26],oak)
    for(const z of [-1.62,.66,2.94,5.22]){
      g.post([u,-1,z],[u,1.53,z],.139,oak)
      g.post([u,1.51,z],[u,1.63,z],.15,brass)
      for(let i=0;i<3;i++)g.ring([u,1.21+i*.049,z],[.155,.155,.34],0xd6b17a,[Math.PI/2,0,0])
      if(u>9&&z<5)g.post([u,1.38,z],[u,1.38,z+2.28],.028,0xd2ae70)
      if(u<9)g.ring([7.75,.61,z+.21],[.29,.29,.69],0x283135,[0,Math.PI/2,0])
    }
    lamp(g,u,1.62,-1.62)
  }
  // Slung net and two paddles just under the fishing shed's eaves.
  const net=(u:number,v:number):Point=>[-12.63+.21*v,4.43-1.42*v-.53*Math.sin(Math.PI*u),-6.8+2*u+.14*v]
  for(let i=0;i<=10;i++)for(let j=0;j<10;j++){
    g.post(net(j/10,i/10),net((j+1)/10,i/10),.013,0xd6ad73)
    if(!j)g.post(net(i/10,0),net(i/10,1),.013,0xd6ad73)
  }
  for(const z of [-4.1,-3.79]){
    g.post([-12.85,4.31,z],[-12.54,2.77,z+.29],.037,oak)
    g.beveledBox([-12.54,2.78,z+.29],[.11,.6,.18],ochre,[-.18,0,.2])
  }
}
