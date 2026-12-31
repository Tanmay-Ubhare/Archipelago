import type { Coast } from './oceanFields'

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
  cove: { name:'Smuggler’s Cove', anchor:{x:-150,z:-4} },
  fish: { name:'Fishing Village', anchor:{x:114,z:-47} },
  falls: { name:'Waterfall Cove', anchor:{x:69,z:-71} },
  roots: { name:'Mangrove Sanctuary', anchor:{x:-105,z:-26} },
  race: { name:'Racing Track', anchor:{x:-166,z:-82} },
} as const

function placed(name:string,height:number,offset:Vertex,corners:Vertex[]){
  const [dx,dz]=offset
  return {...bank(name,height,corners.map(([x,z])=>[x+dx,z+dz])),dx,dz}
}
export const fishingCoast=placed(landmarks.fish.name,4.3,[0,0],[
  [108,-56],[109,-60.5],[115,-64.2],[123,-65],[132,-60],[136,-48],[131,-35],[122,-27],
  [115,-27],[110,-30],[111,-35],[116,-38],[117,-46],[116,-53],[111,-54],
])
export const explorationSites = {
  atoll: { name:landmarks.atoll.name, anchor:{x:-87,z:7} },
  mine: { name:landmarks.mine.name, anchor:{x:-48,z:-101} },
  ridge: { name:landmarks.mill.name, anchor:{x:38,z:-35} },
  waterfall: { name:landmarks.falls.name, anchor:{x:69,z:-63} },
  mangroves: { name:'Mangrove Channel', anchor:{x:-105,z:-7} },
  ruins: { name:landmarks.ruins.name, anchor:{x:56,z:40} },
  volcano: { name:landmarks.fire.name, anchor:{x:2,z:-147} },
  wreck: { name:landmarks.cove.name, anchor:{x:-134,z:-3} },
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

function marsh(name:string,outline:Vertex[]){
  const {x,z}=landmarks.roots.anchor
  return placed(name,.44,[x,z],outline)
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
    [68,26],[74,29],[82,37],[90,43],[102,43],[112,41],[122,34],[122,43],
    [108,48],[88,49],[76,44],[66,34],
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
  placed('Race lagoon',1.15,[0,0],[
    [-150,-50],[-166,-51],[-181,-64],[-181,-97],[-169,-111],[-146,-112],
    [-130,-103],[-112,-83],[-112,-66],[-124,-53],[-134,-49],[-134,-55],
    [-119,-68],[-119,-80],[-138,-101],[-152,-106],[-167,-103],[-174,-94],
    [-174,-64],[-161,-55],[-150,-55],
  ]),
  // A single quarry plateau with a harbour cut into its southwest cliff.
  placed('Western highlands',5.3,[0,0],[
    [-144,-141],[-128,-151],[-111,-155],[-97,-168],[-80,-173],[-52,-170],
    [-32,-158],[-35,-144],[-21,-132],[-22,-117],[-31,-108],[-35,-111],[-37,-117],[-42,-117],[-45,-115],[-46,-109],
    [-49,-106],[-53,-107],[-55,-112],[-57.35,-112.98],[-58.73,-115.22],[-60.84,-113],[-63,-110],
    [-77,-110],[-95,-103],[-109,-111],[-112,-122],[-112,-134],[-122,-134],
    [-123,-119],[-137,-121],[-147,-130],
  ]),
  placed('Volcano island',6.3,[landmarks.fire.anchor.x,landmarks.fire.anchor.z],[
    [-18,-4],[-15,-10],[-7,-16],[0,-18],[8,-14],[15,-10],[22,-6],[22,1],
    [18,6],[13,9],[9,8],[6,8],[2,7],[-2,6],[-6,2],[-11,-1],[-15,.2],
  ]),
  // Northern ridges wrap the inland side of the clock tower and observatory.
  placed('Eastern highlands',5.6,[0,0],[
    [36,-136],[46,-150],[70,-158],[83,-166],[109,-165],[130,-154],
    [136,-140],[129,-124],[117,-130],[99,-135],[83,-126],[77,-111],
    [71,-106],[70,-127],[57,-132],[44,-129],
  ]),
  placed('Waterfall headland',5.2,[25,-84],[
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
  marsh('Mangrove shoals',[
    [-6.3,-9.6],[-4.1,-12.6],[-.6,-15.4],[3,-13.3],[7,-9.1],[5.4,-6.1],
    [3.8,-6.9],[2,-6.65],[.7,-5.2],[-.4,-7.5],[-3.1,-7.65],[-4,-8.8],
  ]),
  marsh('Eastern mangrove bank',[
    [8.7,-1.3],[10.4,-3.6],[13.5,-2.4],[15,-.1],[13.5,2.6],[11.4,3.7],[10.3,2.4],[10.1,.6],
  ]),
  marsh('Sanctuary shoal',[
    [-15,1.1],[-12.3,-3.1],[-9,-5.2],[-6.6,-3.2],[-5.6,-1.9],[-6.4,-.7],
    [-8.1,-.8],[-8.4,1.4],[-10.6,1.9],[-12,3.4],
  ]),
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
  marsh('Sanctuary mudflat',[[4.1,5],[5.9,3.1],[8.2,2.5],[9.25,3.9],[8,5.34],[5.4,6.34],[4.35,6]]),
  marsh('Sanctuary reed bed',[[-9,6.7],[-7.1,4.6],[-4.6,4.4],[-4.1,5.9],[-6.3,7.6],[-8,7.9]]),
  marsh('Sanctuary entrance',[[-2.61,13.53],[-2.31,11.69],[-.91,11.39],[.5,11.8],[2.6,13.7],[.15,14.95],[-1.4,14.69]]),
] as const
