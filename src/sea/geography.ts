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

const waterfall = bank('Waterfall headland', 5.2, [
  [31,4],[38,1],[48,2],[57,4],[64,9],[65,17],[60,23],[52,25],
  [49,16],[43,14],[38,17],[38,22],[30,20],[27,13],
])
const mangroves = bank('Mangrove shoals', 1.25, [
  [77,17],[82,14],[89,16],[93,20],[92,24],[86,28],[79,27],[77,23],[76,21],
])
const wreck = bank('Shipwreck headland', 4.6, [
  [-102,33],[-92,28],[-80,29],[-72,32],[-65,31],[-60,35],[-71,37],
  [-74,42],[-68,46],[-62,47],[-70,52],[-85,55],[-99,51],[-105,43],
])
export const fishingCoast = bank('Fishing Village', 2.5, [
  [98,-15],[108,-20],[121,-18],[132,-12],[135,0],[130,10],
  [119,14],[109,12],[101,8],[99,2],[93,-3],[94,-10],
])

export const explorationSites = {
  waterfall: { name: 'Waterfall Cove', anchor: { x: 44, z: 21 } },
  mangroves: { name: 'Mangrove Channel', anchor: { x: 71, z: 23 } },
  wreck: { name: 'Shipwreck Cove', anchor: { x: -66, z: 41 } },
  fishing: {
    name: fishingCoast.name, anchor: { x: 105, z: 1 },
    dock: { x: 89, z: 5, yaw: Math.PI / 2 },
    spawn: { x: 88, z: 5, yaw: -Math.PI / 2 },
    pier: [94, 3.5, 103, 7.5] as const,
  },
} as const

export const geographyCoasts = [
  bank('West breakwater', 5.9, [
    [-131,59],[-143,53],[-151,45],[-156,29],[-151,10],[-156,-6],
    [-158,-31],[-167,-57],[-166,-80],[-174,-108],[-166,-143],[-151,-158],
    [-139,-155],[-145,-132],[-143,-111],[-149,-87],[-141,-57],[-134,-38],
    [-133,-14],[-128,5],[-134,26],[-129,42],[-122,55],
  ]),
  bank('Northern outer coast', 6.5, [
    [-137,-161],[-140,-179],[-125,-187],[-107,-189],[-91,-183],[-77,-178],
    [-60,-176],[-49,-170],[-39,-175],[-24,-185],[-3,-191],[19,-185],
    [37,-178],[54,-175],[70,-181],[85,-188],[107,-184],[124,-176],
    [131,-162],[123,-149],[115,-151],[107,-168],[94,-174],[81,-170],
    [63,-158],[47,-156],[33,-160],[20,-169],[2,-174],[-14,-172],[-29,-161],
    [-42,-150],[-55,-151],[-71,-158],[-85,-168],[-103,-173],[-119,-170],
  ]),
  bank('Northwest bend island', 4.5, [
    [-119,-120],[-120,-137],[-110,-150],[-95,-151],[-84,-140],
    [-87,-129],[-99,-122],[-107,-114],
  ]),
  bank('West channel ridge', 3, [
    [-119,-86],[-115,-79],[-115,-69],[-113,-57],[-113,-47],
    [-117,-43],[-121,-51],[-120,-64],[-122,-78],
  ]),
  bank('North race islands', 4.8, [
    [-35,-136],[-24,-145],[-10,-151],[5,-151],[17,-145],[25,-137],
    [15,-134],[-3,-136],[-19,-131],
  ]),
  bank('Northeast bend island', 3.7, [
    [69,-137],[77,-145],[86,-153],[96,-151],[95,-143],[88,-136],[78,-134],
  ]),
  bank('Gallery west ridge', 5.8, [
    [-41,-104],[-41,-115],[-29,-117],[-16,-113],[2,-115],[10,-111],
    [10,-105],[-8,-104],[-19,-107],[-28,-104],[-33,-96],
  ]),
  bank('Port Authority peninsula', 2.3, [
    [109,-128],[123,-130],[137,-123],[145,-108],[141,-92],[132,-78],
    [117,-72],[109,-77],[115,-90],[108,-98],[105,-111],
  ]),
  bank('Observatory and village headland', 2.7, [
    [77,-44],[91,-49],[107,-44],[124,-45],[136,-35],[139,-21],
    [130,-14],[117,-15],[106,-22],[97,-25],[90,-22],[81,-22],
    [78,-28],[80,-34],[74,-38],
  ]),
  bank('Lower harbour cape', 3.5, [
    [-45,15],[-40,16],[-35,20],[-24,22],[-15,23],[-16,30],[-29,33],
    [-41,29],[-47,22],
  ]),
  bank('Southwest sandbar', 1.28, [
    [-112,68],[-104,70],[-94,71],[-82,71],[-71,69],[-63,70],
    [-65,76],[-76,80],[-97,79],[-108,75],
  ]),
  bank('Eastern mangrove bank', 1.15, [
    [111,23],[120,20],[127,22],[133,28],[127,35],[119,33],[113,29],
  ]),
  wreck, waterfall, mangroves, fishingCoast,
] as const
