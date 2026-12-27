import { Geometry, type Point, randomSequence } from './geometry'
import { glyphs } from './homeVillage'
import { channel, world } from './world'

const ink = 0x243e46, teal = 0x156162, brass = 0xe6aa51, cream = 0xffedc5
const iron = 0x435562, slate = 0x425660, rust = 0xb55738, glass = 0x437985
const yellow = 0xffbc27, concrete = 0xd5bd98
const letters = {
  ...glyphs,
  P: [[0,0,0,1,.5,1,.7,.8,.7,.63,.5,.46,0,.46]],
  O: [[0,.2,0,.8,.2,1,.5,1,.7,.8,.7,.2,.5,0,.2,0,0,.2]],
  J: [[.15,1,.65,1,.65,.2,.5,0,.17,0,0,.2]],
  C: [[.7,.84,.53,1,.17,1,0,.82,0,.18,.17,0,.53,0,.7,.16]],
  S: [[.7,.84,.55,1,.16,1,0,.84,0,.65,.18,.51,.53,.49,.7,.35,.7,.16,.54,0,.16,0,0,.16]],
  I: [[.35,1,.35,0],[.1,1,.6,1],[.1,0,.6,0]],
  '>': [[0,.5,.8,.5],[.44,.89,.83,.5,.44,.11]],
} satisfies Record<string, number[][]>

function board(g: Geometry, text: string, x: number, y: number, z: number, size: number) {
  const width = (text.length + .55) * size
  g.beveledBox([x,y,z],[width,size*1.62,.18],ink)
  g.box([x,y-size*.765,z+.095],[width,.05,.04],brass)
  const alphabet: Record<string, number[][]> = letters
  for (let i=0; i<text.length; i++) {
    const left = x + (i - text.length/2 + .15)*size
    for (const line of alphabet[text[i]] ?? []) {
      for (let n=2; n<line.length; n+=2) {
        const [a,b,c,d] = line.slice(n-2,n+2)
        g.box([left+(a+c)*size/2,y+(b+d-1)*size/2,z+.12],
          [(Math.hypot(c-a,d-b)+.09)*size,.13*size,.064],text[i]==='>' ? yellow : cream,
          [0,0,Math.atan2(d-b,c-a)])
      }
    }
  }
}

function waterfront(g: Geometry) {
  const rand = randomSequence(2204)
  const decks = world.projects.boundaries.piers
  for (const [i,[west,north,east,south]] of decks.entries()) {
    const width = east-west, depth = south-north, x = (west+east)/2, z = (north+south)/2
    g.box([x,.29,z],[width-.1,1.94,depth-.1],0x805945)
    for (let row=0;row<3;row++) {
      const count = Math.ceil(width/1.65)+row%2
      for (let j=0;j<count;j++) g.box([west+(j+.5)*width/count,.07+row*.425,south-.09],
        [width/count-.025,.403,.19], [0x876c5c,0x946955,0xa37a60][Math.floor(rand()*3)])
    }
    g.box([x,1.32,z],[width,.33,depth],concrete)
    for (const side of [-1,1]) {
      const edge = x + side*(width/2-.24)
      g.box([edge,.98,z],[.34,.42,depth],0x694433)
      for (let t=north+.36;t<south;t+=2.45) {
        g.post([edge,-1,t],[edge,1.54,t],.24,0x754737)
        g.post([edge,1.5,t],[edge,1.59,t],.25,iron)
      }
    }
    const count = Math.ceil(width/2.5)
    for (let j=0;j<count;j++) {
      const u=west+(j+.5)*width/count
      g.box([u,.68,south-.07],[.33,1.26,.21],ink)
      g.ring([u,.64,south+.055],[.34,.34,.72],0x282f31)
      if (j%2===0) {
        g.post([u,1.49,south-.44],[u,1.82,south-.44],.14,ink)
        g.post([u,1.8,south-.44],[u,1.89,south-.44],.195,brass)
      }
    }
    if (i!==1) {
      const length = 2.6
      for (let k=0;k<10;k++) g.box([x,1.51,south-(k+.5)*length/10],
        [width-.06,.07,length/10-.014], [0xac794f,0xb98861,0xa67148][k%3])
    }
  }
  for (const z of [-67.41,-63.59]) g.box([-10.42,1.61,z],[.31,.21,.47],ink)
}

function gantry(g: Geometry) {
  const { x } = channel.crane
  // Keep the high beam behind the visitor's camera corridor at the berth.
  const z = channel.crane.z - 3.4
  for (const dx of [-1.45,1.45]) {
    for (const dz of [-1.62,1.62]) {
      g.beveledBox([x+dx,1.83,z+dz],[.85,.73,.87],slate)
      g.post([x+dx,2,z+dz],[x+dx*.55,7.67,z+dz*.5],.32,yellow)
      g.post([x+dx,2.38,z+dz],[x-dx*.55,6.97,z+dz*.5],.106,0xd38322)
      g.post([x+dx,2.38,z+dz],[x+dx*.55,6.97,z-dz*.5],.1,0xd78b1b)
      for (const h of [1.69,1.97]) g.box([x+dx,h,z+dz],[.86,.09,.88],yellow)
    }
  }
  for (const dx of [-.3,.3]) g.post([x+dx,1.5,z+1.93],[x+dx,8.37,z+1.93],.05,iron)
  for (let i=0;i<20;i++) g.box([x,1.8+i*.33,z+1.93],[.66,.047,.066],cream)
  g.beveledBox([x,7.6,z],[4.25,.46,3.9],slate)
  g.post([x,7.8,z],[x,8.1,z],1.54,0x89522e)
  g.beveledBox([x-.78,8.8,z],[2.55,1.52,2.66],yellow)
  for (let j=0;j<7;j++) g.box([x-1.72+j*.19,8.83,z+1.345],[.099,.7,.05],iron)
  g.beveledBox([x+1.18,8.96,z+.56],[1.62,1.84,2.11],yellow)
  g.box([x+1.18,9.12,z+.56],[1.72,1.02,2.16],glass)
  for (const a of [-.77,0,.77]) g.box([x+1.18+a,9.1,z+1.65],[.076,1.1,.06],ink)
  g.box([x+1.17,9.78,z+.56],[2,.19,2.49],slate)
  for (let i=0;i<4;i++) g.beveledBox([x-4.44,8.51+.39*i,z],[2.02,.36,2.33],i===3?yellow:0x78645a)
  for (const side of [-1,1]) {
    const depth = z+side*.69
    for (const h of [9.98,11.34]) g.box([x+3.6,h,depth],[18.1,.29,.28],yellow)
    for (let i=0;i<14;i++) {
      const u=x-5.4+i*1.29, rise=i%2*1.36
      g.post([u,9.98+rise,depth],[u+1.29,11.34-rise,depth],.114,yellow)
      if (side===1 && i%2===0) g.box([u,10,z],[.18,.16,1.38],0xcb7927)
    }
    for (const end of [-5.28,1.75,11.96]) {
      g.post([x,14.55,depth],[x+end,11.43,depth],end===1.75?.15:.054,end===1.75?yellow:iron)
    }
    g.post([x,14.55,depth],[x-1.22,11.43,depth],.15,yellow)
  }
  g.box([x,14.55,z],[.54,.34,1.77],rust)
  const trolley = x+2.44
  g.beveledBox([trolley,9.72,z],[1.63,.56,1.78],ink)
  for (const u of [-.47,.47]) g.post([trolley+u,9.75,z+.87],[trolley+u,9.75,z+.99],.265,brass)
  const hoist = new Geometry()
  for (const dx of [-.36,.36]) hoist.box([dx,-2.08,0],[.059,4.16,.059],ink)
  hoist.box([0,-4.23,0],[1.09,.59,.68],yellow)
  for (const dx of [-.32,0,.32]) hoist.box([dx,-4.23,.35],[.15,.6,.034],ink,[0,0,-.35])
  const path: Point[] = [[0,-4.5,0],[0,-4.86,0],[-.29,-5.08,0],[-.21,-5.39,0],[.15,-5.42,0],[.35,-5.16,0]]
  for (let i=1;i<path.length;i++) hoist.post(path[i-1],path[i],.092,iron)
  const hook = hoist.build('Suspended travelling hook',true,.49)
  hook.position.set(trolley,9.51,z)
  return hook
}

function warehouse(g: Geometry, x: number, z: number, w: number, d: number, tone: number) {
  const front = z+d/2
  g.box([x,1.3,z],[w+.42,2.05,d+.5],0x96664d)
  g.box([x,4.14,z],[w,3.7,d],tone)
  for (const s of [-1,1]) {
    const edge = x+s*w/2
    g.face(tone,[x-w/2,5.97,z+d/2*s],[x+w/2,5.97,z+d/2*s],[x,7.64,z+d/2*s])
    const slope = Math.atan2(1.66,w/2)
    const span = Math.hypot(1.66,w/2)+.52
    g.box([x+s*w/4,6.82,z],[span,.17,d+.87],slate,[0,0,-s*slope])
    for (let j=0;j<=14;j++) g.box([x+s*w/4,6.93,z+(d+.86)*(j/14-.5)],
      [span,.075,.094],0x74878a,[0,0,-s*slope])
    g.box([edge,4.1,front],[.24,3.84,.32],ink)
    for (let j=0;j<5;j++) g.box([edge,4.7,front-.89-j*(d-1.78)/4],[.06,1.23,1.14],glass)
  }
  g.box([x,7.71,z],[.28,.21,d+1],ink)
  g.box([x,3.75,front],[w*.62,3,.16],ink)
  for (let j=0;j<11;j++) g.box([x,2.56+j*.24,front+.11],[w*.55,.213,.14],teal)
  g.box([x,5.37,front+.46],[w*.73,.17,1.15],rust,[.12,0,0])
  g.box([x,6.29,front+.02],[w*.51,.52,.11],glass)
  for (const n of [-1,0,1]) g.box([x+n*w*.13,6.29,front+.09],[.08,.53,.1],cream)
}

function yard(g: Geometry) {
  warehouse(g,-9,-85,10,8,0xe4b778)
  warehouse(g,1.7,-86,8.6,7,cream)
  // Broad paved apron and terraced approach to the higher warehouse floors.
  g.box([-2,1.38,-81.26],[22,1.82,3.5],concrete)
  for (let i=0;i<5;i++) g.box([-2,1.48+i*.164,-77.94-.36*i],[22,.29,.4],0xc59c72)
  for (let n=-4;n<=4;n++) g.box([n*1.52,1.495,-74.28],[1.5,.04,6.71],n%2?0xe1cba3:0xdac49e)
  for (const [x,y,z,color] of [[-10,2.68,-74,rust],[-7.55,2.68,-74.6,teal],[-10,5.05,-74,0xe29b36],[-7.55,5.05,-74.6,0x9a4835]]) {
    g.beveledBox([x,y,z],[2.32,2.36,5.9],color)
    for (let j=0;j<13;j++) {
      for (const side of [-1,1]) g.box([x+side*1.16,y,z-2.62+j*.43],[.074,2.13,.13],color)
      g.box([x,y+1.185,z-2.62+j*.43],[2.1,.05,.13],color)
    }
    for (const side of [-1,1]) {
      g.box([x+side*.55,y,z+2.96],[1.04,2.13,.07],0x493b36)
      g.box([x+side*.55,y,z+3],[.98,2.05,.06],color)
      for (const off of [.28,.81]) g.box([x+side*off,y,z+3.06],[.055,2.13,.06],0xcbb996)
    }
  }
  for (const [x,z] of [[4.65,-74.8],[3,-75.32],[4.52,-73.35],[5.24,-76.71]]) {
    for (const u of [-.52,0,.52]) g.box([x+u,1.62,z],[.14,.22,1.2],0x82482b)
    for (let i=0;i<6;i++) g.box([x,1.76,z-.51+i*.2],[1.41,.09,.17],0xd99b5e)
    g.beveledBox([x,2.29,z],[1.24,1,1.15],0xb97e4c)
    for (const u of [-.43,.43]) g.box([x+u,2.28,z],[.063,1.06,1.19],iron)
  }
  // Dispatch hut and planters at the ends of the exhibition deck.
  g.beveledBox([7.37,2.77,-79],[3.4,2.58,2.94],cream)
  g.box([7.37,3.08,-77.52],[2.98,1,.08],glass)
  g.box([7.37,4.14,-79],[3.92,.24,3.54],rust,[.085,0,0])
  for (const [x,z] of [[-5.65,-70.85],[8.13,-71.3]]) {
    g.beveledBox([x,1.82,z],[1.73,.61,1.1],0x98543d)
    for (let i=0;i<6;i++) g.rock([x+Math.sin(i*4)*.57,2.15,z+Math.cos(i)*.22],
      [.44,.33+i*.036,.37], [0x367255,0x599553,0x88a64d][i%3],[0,i,.35])
  }
  for (const [x,z] of [[-12.6,-69.1],[8.84,-69.12]]) {
    g.post([x,1.46,z],[x,4.71,z],.085,ink)
    g.post([x,4.7,z],[x,4.7,z+.68],.075,ink)
    g.beveledBox([x,4.61,z+.6],[.64,.13,.45],iron)
    g.box([x,4.48,z+.6],[.53,.16,.36],0xffda78)
  }
}

// The visible front plane and selector centres are shared with the camera and hit targets.
export const display = { ...world.projects.focus, y:5.18, width:12, height:6.4, selector:5.25, rise:2.46 }

function pavilion(g: Geometry) {
  const {x,y,z,selector,rise} = display
  const timber = 0x804527
  g.beveledBox([x,y,z-.28],[12.66,7.03,.47],timber)
  g.box([x,y,z-.1],[12.25,6.62,.18],ink)
  g.box([x,y+1.745,z+.024],[12.1,.055,.069],brass)
  for (const side of [-1,1]) {
    const u = x+side*6.54
    for (const depth of [z-.17,z-4.75]) {
      g.beveledBox([u,5.3,depth],[.49,7.58,.55],timber)
      g.beveledBox([u,1.96,depth],[.76,.94,.82],0x99543b)
      for (const h of [2.48,7.78,8.55]) {
        g.box([u,h,depth],[.59,.22,.63],teal)
        g.post([u,h,depth+.3],[u,h,depth+.35],.066,brass)
      }
    }
    g.box([u,8.73,z-2.5],[.53,.33,6.97],timber)
    g.post([u,7.92,z],[u,8.71,z+.91],.13,timber)
    g.box([x+side*6.13,y,z+.015],[.082,6.76,.1],brass)
    for (const h of [-3.31,1.745,3.31]) {
      g.post([x+side*6.13,y+h,z+.055],[x+side*6.13,y+h,z+.1],.081,iron)
    }
    g.box([x,y+side*3.31,z+.022],[12.31,.085,.106],brass)
    // Lanterns suspended from the front rafters.
    g.post([u,8.68,z+.75],[u,6.91,z+.75],.035,iron)
    g.post([u,6.16,z+.75],[u,6.89,z+.75],.259,0xffd078)
    for (const h of [6.15,6.89]) g.post([u,h-.077,z+.75],[u,h+.077,z+.75],.335,ink)
    for (const dx of [-.19,.19]) g.box([u+dx,6.52,z+.93],[.038,.77,.041],ink)
    const cx=x+side*selector, cy=y+rise
    g.post([cx,cy,z],[cx,cy,z+.085],.55,brass)
    g.post([cx,cy,z+.08],[cx,cy,z+.13],.454,teal)
    g.box([cx,cy,z+.142],[.53,.082,.035],cream)
    for (const dy of [-1,1]) g.box([cx+.14*side,cy+.103*dy,z+.146],
      [.327,.084,.041],cream,[0,0,-side*dy*.76])
    for (let i=0;i<7;i++) {
      const v=z-2.44+side*(i+.5)*.53, h=10.68-i*.249
      g.box([x,h,v],[14.79,.18,.67],i%2?0xa44830:0xbd5d3e,[side*.44,0,0])
    }
    for (let i=0;i<43;i++) {
      const a=x-7.3+i*.347
      g.post([a,10.91,z-2.44],[a,9.14,z-2.44+side*3.81],.077,i%3?0xd5784c:rust)
    }
  }
  g.post([x-7.53,10.93,z-2.44],[x+7.53,10.93,z-2.44],.185,rust)
  g.box([x,8.97,z+.99],[14.84,.32,.32],timber)
  board(g,'PROJECTS',x,9.29,z+1.34,.54)
}

export function projectPort() {
  const g = new Geometry()
  waterfront(g)
  yard(g)
  const hook = gantry(g)
  pavilion(g)
  const fabric = new Geometry()
  fabric.face(rust,[0,0,0],[1.7,-.21,0],[1.34,-.52,0],[0,-.79,0])
  const flag = fabric.build('Dispatch pennant',true)
  flag.position.set(7.37,6.7,-79)
  g.post([7.37,4,-79],[7.37,6.73,-79],.046,ink)
  return {
    quay: g.build('Project Island exhibition quay',true,.68),
    details: [hook,flag],
    update(t: number) {
      hook.rotation.z = .056*Math.sin(t*.64)
      flag.rotation.y = -.42+.22*Math.sin(t*1.84)
    },
  }
}

