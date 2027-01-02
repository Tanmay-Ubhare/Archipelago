import { courseXZ, raceMark } from '../racing/raceCourse.ts'
import type { Coast } from '../water/oceanFields'

type Vertex = readonly [x: number, z: number]

// Round the authored corners without expanding the waterline. Every consumer
// uses the resulting ring, including the water mask and the collision solver.
function bank(name: string, height: number, corners: readonly Vertex[]) {
  const outline: Vertex[] = corners.flatMap(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % corners.length]
    return [[x * .82 + nx * .18, z * .82 + nz * .18], [x * .18 + nx * .82, z * .18 + nz * .82]]
  })
  const xs = outline.map(([x]) => x), zs = outline.map(([,z]) => z)
  const west = Math.min(...xs), east = Math.max(...xs), north = Math.min(...zs), south = Math.max(...zs)
  return { name, height, outline, x: (west + east) / 2, z: (north + south) / 2,
    rx: (east - west) / 2, rz: (south - north) / 2 } satisfies Coast & { name: string }
}

// Authored sites share one north-up chart. Reuse the local beach contours and
// planting plans at their new origins, including the inset for the submarine.
export const landmarks = {
  mill: { name:'Windmill Ridge', anchor:{x:38,z:-9.5} },
  mine: { name:'Crystal Mine', anchor:{x:-48,z:-120} },
  base: { name:'Submarine Base', anchor:{x:-117,z:-133} },
  fire: { name:'Volcano Outpost', anchor:{x:2,z:-174} },
  atoll: { name:'Turtle Atoll', anchor:{x:-87,z:27} },
  ruins: { name:'Sunken Ruins', anchor:{x:54,z:22} },
  cove: { name:'Smuggler’s Cove', anchor:{x:-138,z:-4} },
  fish: { name:'Fishing Village', anchor:{x:114,z:-47} },
  race: { name:'Racing Track', anchor:raceMark },
  slurper: { name:'The Slurper', anchor:{x:23,z:59} },
} as const

export const slurperVortex = {
  x:landmarks.slurper.anchor.x+10.7, z:landmarks.slurper.anchor.z-5.2, radius:2.85, depth:.24,
} as const

function placed(name:string,height:number,offset:Vertex,corners:Vertex[]){
  if(name.startsWith('Race '))corners=corners.map(([x,z])=>courseXZ(x,z))
  const [dx,dz]=offset
  return {...bank(name,height,corners.map(([x,z])=>[x+dx,z+dz])),dx,dz}
}
export const fishingCoast=placed(landmarks.fish.name,4.3,[0,0],[
  [108,-56],[109,-60.5],[115,-64.2],[123,-65],[132,-60],[136,-48],[131,-35],[122,-27],
  [115,-27],[110,-30],[111,-35],[116,-38],[117,-46],[116,-53],[111,-54],
])
export const slurperShoal=placed('Slurper shoal',.91,[landmarks.slurper.anchor.x,landmarks.slurper.anchor.z],[
  [-8.6,0],[-7.8,-2.4],[-5.7,-4.6],[-2.3,-5.8],[2.7,-5.55],[5.5,-4.3],[7.4,-2.4],
  [8,.55],[7.2,3],[4.2,4.9],[.4,6],[-3.1,5.5],[-6,4.1],[-7.8,2.2],
])
export const explorationSites = {
  atoll: { name:landmarks.atoll.name, anchor:{x:-87,z:7} },
  mine: { name:landmarks.mine.name, anchor:{x:-48,z:-101} },
  ridge: { name:landmarks.mill.name, anchor:{x:38,z:-35} },
  submarine: { name:landmarks.base.name, anchor:{x:-117,z:-106} },
  ruins: { name:landmarks.ruins.name, anchor:{x:56,z:40} },
  volcano: { name:landmarks.fire.name, anchor:{x:2,z:-147} },
  wreck: { name:landmarks.cove.name, anchor:{x:landmarks.cove.anchor.x+19,z:landmarks.cove.anchor.z+1} },
  slurper: { name:landmarks.slurper.name, anchor:{x:27,z:41} },
  fishing: {
    name:fishingCoast.name, anchor:landmarks.fish.anchor,
    dock:{x:92,z:-35,yaw:Math.PI/2}, spawn:{x:91,z:-35,yaw:-Math.PI/2},
    pier:[99.6,-40.7,109.4,-38.18] as const,
  },
} as const

const ridgeOutline:Vertex[]=[
  [-15,2],[-12,-1.6],[-8,-6],[-3,-10],[1,-12.2],[6,-9.6],[10,-6],[13,-2.2],
  [13,.4],[10.8,2.12],[8.13,3.31],[6.47,4.35],[4.66,6.36],[1.08,8.89],
  [-3.3,12.68],[-5.41,12.46],[-9.41,9.09],[-13.92,5.92],
]
export const ridgeCoast=placed('Orchard saddle',1.44,[landmarks.mill.anchor.x,landmarks.mill.anchor.z],
  ridgeOutline.map(([x,z]):Vertex=>[-x,-z]))

// Looking south from the approach. Match the station's local axes.
function atollBank(name:string,corners:Vertex[]){
  const {x,z}=landmarks.atoll.anchor
  return placed(name,.76,[x,z],corners.map(([u,v]):Vertex=>[-u,-v]))
}

function navalShore(name:string,outline:Vertex[]){
  const {x,z}=landmarks.base.anchor
  return placed(name,.74,[x,z],outline)
}

export const geographyCoasts = [
  // Narrow necks overlap the dry interior of each sculpted headland.
  placed('Home harbour wall',2.36,[0,0],[
    [-28,11],[-17,8],[-9,10],[4,10],[14,9],[24,4],[33,1],[39,6],
    [47,13],[42,23],[32,21],[23,30],[11,24],[5,21],[-9,23],[-23,25],[-33,19],
  ]),
  // The ridge faces the northern channel, with local +Z toward the pier.
  ridgeCoast,
  placed('Beacon point',2.2,[0,0],[
    [68,26],[73,28],[75,32],[74,38],[70,37],[66,34],
  ]),
  placed('Lighthouse sign rock',1.54,[0,0],[
    [89.88,36.46],[91.74,33.39],[95.67,32.34],[98.24,34.88],[97.87,37.49],
    [95.27,39.39],[91.21,38.41],
  ]),
  placed('Authority sign beach',1.16,[0,0],[
    [35.4,-100],[36.4,-103.3],[40,-104.6],[44.4,-103],[46,-100.3],[44.6,-97.3],[40,-96.4],[36,-97.8],
  ]),
  placed('Clocktower ridge',3.4,[0,0],[
    [62,-124],[64,-137],[76,-144],[98,-136],[114,-122],[98,-97],
    [85,-88],[74,-99],[66,-107],[64,-120],
  ]),
  placed('Cascade ridge',4.8,[0,0],[
    [58,-79],[68,-94],[85,-105],[89,-95],[85,-86],[82,-77],[76,-70],[67,-77],
  ]),
  placed('Village headland',3.3,[0,0],[
    [124,-91],[130,-101],[136,-83],[133,-69],[139,-57],[133,-40],[128,-47],[123,-63],[124,-78],
  ]),
  placed('Slipway headland',2.9,[0,0],[
    [-80,-54],[-56,-52],[-45,-40],[-38,-37],[-24,-39],[-26,-32],[-46,-34],[-65,-42],
  ]),
  placed('Race grandstand',1.36,[0,0],[
    [-180,-91],[-174,-98],[-169,-89],[-168.6,-75],[-168.6,-62],[-164,-53],
    [-158,-48],[-162,-43],[-173,-48],[-180,-62],
  ]),
  // A single quarry plateau with a harbour cut into its southwest cliff.
  placed('Western highlands',5.3,[0,0],[
    [-144,-141],[-128,-151],[-111,-155],[-97,-168],[-80,-173],[-52,-170],
    [-32,-158],[-35,-144],[-21,-132],[-22,-117],[-31,-108],[-35,-111],[-37,-117],[-42,-117],[-45,-115],[-46,-109],
    [-49,-106],[-53,-107],[-55,-112],[-57.35,-112.98],[-58.73,-115.22],[-60.84,-113],[-63,-110],
    [-77,-110],[-97,-105],[-102,-112],[-104,-123],[-105,-134],[-109,-137],
    [-124,-137],[-130,-134],[-131,-123],[-137,-121],[-147,-130],
  ]),
  placed('Volcano island',6.3,[landmarks.fire.anchor.x,landmarks.fire.anchor.z],[
    [-18,-4],[-15,-10],[-7,-16],[0,-18],[8,-14],[15,-10],[22,-6],[22,1],
    [18,6],[13,9],[9,8],[6,8],[2,7],[-2,6],[-6,2],[-11,-1],[-15,.2],
  ]),
  // Northern ridges wrap the inland side of the clock tower and observatory.
  placed('Eastern highlands',5.6,[0,0],[
    [36,-136],[46,-150],[70,-158],[83,-166],[109,-165],[130,-154],
    // A single apron wraps the rear shelf, with a shallow outlet to the east.
    [136,-141],[137,-133],[135,-126],[137,-117],[134,-109],[128,-103],
    [119,-99],[109,-99],[99,-101],[92,-105],[83,-113],[77,-111],
    [71,-106],[70,-127],[57,-132],[44,-129],
  ]),
  placed('Palm headland',5.2,[25,-84],[
    [31,4],[38,1],[48,2],[53,5],[56,12],[57,19],[55,23],[52,25],
    [49,16],[43,14],[38,17],[38,22],[30,20],[27,13],
  ]),
  fishingCoast,
  placed('Lower harbour cape',3.5,[67,-36],[
    [-16,25],[-15,22],[-9,18],[-7,19],[4,21],[6,33],
    [1,42],[-14,38],[-17,34],
  ]),
  placed('Temple beach',1.1,[landmarks.ruins.anchor.x,landmarks.ruins.anchor.z],[
    [-6.45,-12.65],[-3.6,-15.71],[.36,-16.82],[4.72,-14.66],[7.41,-10.94],
    [6.87,-8.89],[4.41,-7.3],[1.97,-7.24],[.64,-9.31],[-3.41,-9.84],
  ]),
  navalShore('Naval west quay',[[-14,-4],[-3.5,-4],[-3.5,1.3],[-4.14,2.3],[-4.14,9.75],[-10.9,10.39],[-13.7,8.1]]),
  navalShore('Naval east quay',[[3.5,-4],[14,-4],[13,8.51],[11.53,10.64],[4.11,9.72],[4.11,2.3],[3.5,1.3]]),
  navalShore('Naval sign point',[[-11.6,9],[-7.3,9],[-7.1,12.19],[-9.14,13.07],[-11.95,11.43]]),
  // Cove coordinates look west from the channel. Local +Z points out to sea.
  placed('Shipwreck headland',.74,[landmarks.cove.anchor.x,landmarks.cove.anchor.z],[
    [-12,9],[-16,3],[-15,-5],[-12,-9],[-8,-9],[-6,-6],[-6,-3],
    [-4,0],[-4,4],[-6,8],[-3,10],[1,9],[5,11],[5,15],[1,18],[-5,17],[-9,13],
  ]),
  atollBank('Turtle Atoll',[
    [-6,-12],[-4,-15],[-1,-16.9],[4,-16],[7,-13.8],[9,-11],[13,-9],
    [15.4,-5],[15.8,-1],[14.5,2],[14.7,4],[12.4,6.3],[9.5,7.1],[8.8,5.7],
    [10.4,2.1],[10.1,-2.3],[8.3,-4.5],[5.1,-6.2],[3.3,-10.1],[1,-11.4],
    [-2,-11.1],[-4.4,-10.1],
  ]),
  atollBank('Atoll west arm',[
    [-15.7,-1],[-14,-5],[-11,-6.6],[-9.5,-5],[-10.4,-2],[-9.8,.1],[-11,1.8],[-14,1.4],
  ]),
  placed('Southwest sandbar',1.28,[0,-24],[
    [-112,68],[-104,70],[-94,71],[-82,71],[-71,69],[-63,70],
    [-65,76],[-76,80],[-97,79],[-108,75],
  ]),
  placed('Home sign beach',1.26,[0,0],[
    [7.2,-17.6],[9.7,-19.6],[15,-21.1],[19.35,-18.8],[18,-14.3],[13,-12],[8.3,-13.84],
  ]),
  placed('Home bridge garden',1.36,[0,0],[
    [-19,-16],[-16,-18.96],[-10,-19.08],[-7.5,-17.85],[-7.6,-13.6],[-10,-12.4],[-16,-12.25],
  ]),
  placed('Shipyard slipway',1.38,[0,-19],[
    [-86,-38],[-75,-41],[-61,-36],[-52,-27],[-50,-19],[-51,-13],
    [-56,-11.5],[-66,-11.7],[-75,-11.6],[-82,-12.2],[-85,-16],[-86,-26],
  ]),
  placed('Shipyard sand spit',.91,[0,-19],[
    [-83,-1],[-78,-2.14],[-74,-1.02],[-71.51,1.64],[-74,3.57],[-79,3.88],[-83,2.46],
  ]),
  placed('Project headland',7.7,[0,0],[
    [-21,-98],[-24,-105],[-16,-110],[-6,-114],[5,-113],[13,-109],[19,-104],
    [21,-96],[19,-87],[16,-86],[14,-93],[10,-99],[6,-102],[-10,-102],[-15,-98],
  ]),
  placed('Freight beach',1.36,[0,0],[
    [13,-94],[18,-96],[22,-90],[21,-81],[18.9,-76],[19,-72],[16,-68.2],
    [13,-67.6],[11,-70.5],[14,-82],
  ]),
  placed('Fish market sandbar',.88,[0,0],[
    [97.63,-35.69],[99.68,-38.43],[103.45,-38.19],[105.17,-35.29],
    [104.22,-32.83],[101.88,-31.91],[98.68,-32.77],
  ]),
  placed('Crane point',1.54,[0,0],[
    [-17,-98],[-19,-91],[-19,-82],[-22,-76],[-21,-70],[-18,-68],[-15,-69],[-16,-78],[-15,-96],
  ]),
  placed('Cove lookout',.65,[landmarks.cove.anchor.x,landmarks.cove.anchor.z],[
    [-2,-12],[-4,-15],[0,-18],[4,-17],[6,-14],[5,-11],[2,-10],
  ]),
  placed('Cove sign beach',.74,[landmarks.cove.anchor.x,landmarks.cove.anchor.z],[
    [4,13],[5,8],[8,4],[10,1.72],[12.82,2.8],[14.66,6],[12,10],[9,12],
  ]),
  placed('Outpost sign beach',1.07,[landmarks.fire.anchor.x,landmarks.fire.anchor.z],[
    [-6,18],[-3,16],[1,16],[5,18],[3,21],[0,22],[-5,21],
  ]),
  placed('Ruins sign beach',.91,[landmarks.ruins.anchor.x,landmarks.ruins.anchor.z],[
    [-1.26,11.64],[-.06,9.84],[2.54,8.82],[5.21,9.11],[5.79,10.81],
    [4.71,12.69],[2.91,13.91],[.37,14.17],
  ]),
  atollBank('Atoll sign beach',[
    [-3.9,12.2],[-2.5,10.4],[.4,9.9],[3.5,11],[3.9,13.4],[2.3,15.4],[-1,15.8],[-3.4,14.4],
  ]),
  placed('Race north point',1.42,[0,0],[[-164,-106],[-158,-111],[-145,-111],[-139,-105],[-151,-104],[-161,-100]]),
  placed('Race bridge island',1.37,[0,0],[[-119,-52],[-114,-56],[-109,-50],[-109,-39],[-113,-34],[-118,-38],[-119,-44]]),
  placed('Race beach',1.21,[0,0],[[-141,-39],[-137,-42],[-135,-36],[-137,-29],[-143,-26],[-151,-29],[-152,-37]]),
  placed('Race sign island',1.31,[0,0],[[-133,-19],[-127,-22],[-120,-18],[-122,-13],[-128,-12],[-133,-14]]),
  // The detached spit leaves a through channel west of the lighthouse sign.
  placed('Beacon spit',2.2,[0,0],[
    [89,44],[102,43],[112,41],[122,34],[122,43],[108,48],[92,49],[87,47],
  ]),
  slurperShoal,
] as const
