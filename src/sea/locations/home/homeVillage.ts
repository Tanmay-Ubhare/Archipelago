import { terrainSampler } from '../../terrain/terrainSampler'
import { BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, LOD, Mesh, Vector3 } from 'three'
import { Geometry, randomSequence, type Point } from '../../terrain/geometry'
import { channel } from '../../world/world'
import { homeModule, type Placement } from './homeModules'
import { shadeHomeDetail } from './homeShading'
import { coastalPalette } from '../../rendering/coastalPalette'

const timber = 0x654633
const oldWood = 0x946543
const plaster = 0xffe4ba
const wallStone = [0x9d5943, 0x8c4c39, 0xa96147, 0xaa6a50, 0x925540]
const terracotta = [0xa75943, coastalPalette.tile, 0xbe674d, 0xc87254, 0xb56247, 0xca785a]
const seaGreenRoof = [0x245c5a,0x2b6966,0x397773,0x427c75,0x316663,0x508881]
const enamel = 0x467064
const dark = 0x324e4b

// Sample the actual terrain at build time so foundations and plant roots
// meet the Stage 16 relief even where elevations change between buildings.
export function groundSampler(shore: Group) {
  const terrain = shore.children.find(mesh => mesh instanceof Mesh && !(mesh instanceof InstancedMesh))!
  const sample = terrainSampler(terrain as Mesh, 20)
  return (x: number, z: number) => {
    return sample(x,z)?.point.y ?? -1
  }
}
export type Ground = ReturnType<typeof groundSampler>

function at(frame: Point, yaw: number, point: Point): Point {
  const [x, y, z] = point
  return [frame[0] + x * Math.cos(yaw) + z * Math.sin(yaw),
    frame[1] + y, frame[2] - x * Math.sin(yaw) + z * Math.cos(yaw)]
}

// Place rotated buildings into the same instance batches.
function fixture(mesh: Geometry, origin: Point, yaw: number) {
  return {
    box(p: Point, size: Point, color: number, pitch = 0, roll = 0) {
      const centre = at(origin, yaw, p)
      const rotation: Point = [pitch, yaw, roll]
      // Thin fittings and lettering read as straight edges at gameplay scale.
      if (Math.min(...size) < .105) mesh.box(centre, size, color, rotation)
      else mesh.beveledBox(centre, size, color, rotation)
    },
    post(a: Point, b: Point, size: number, color: number) {
      mesh.post(at(origin, yaw, a), at(origin, yaw, b), size, color)
    },
    face(color: number, a: Point, b: Point, c: Point, d?: Point) {
      mesh.face(color, at(origin, yaw, a), at(origin, yaw, b), at(origin, yaw, c),
        d && at(origin, yaw, d))
    },
  }
}
type Fixture = ReturnType<typeof fixture>

function gable(walls: Fixture, tiles: Fixture, depth: number, span: number, eave: number,
    rise: number, random: () => number, hip = 0, palette = terracotta) {
  const half = span / 2
  const pitch = Math.atan(rise / half)
  const slope = Math.hypot(half, rise)
  const rows = Math.ceil(slope / .54)
  for (const side of [-1, 1]) {
    const front = depth / 2, ridge = front - hip
    tiles.face(palette[0], [-front, eave, side * half], [front, eave, side * half],
      [ridge, eave + rise, 0], [-ridge, eave + rise, 0])
    walls.box([0, eave - .018, side * half], [depth, .18, .13], timber)
    for (let j = 0; j < rows; j++) {
      const t = (j + .44) / rows
      const xMax = ridge + hip * t
      const count = Math.ceil(xMax * 2 / .46)
      const width = xMax * 2 / count
      for (let i = 0; i < count; i++) {
        const x = -xMax + (i + .5) * width
        const y = eave + rise * (1 - t)
        const z = side * half * t
        const tint = palette[Math.floor(random() * palette.length)]
        tiles.box([x, y + .05, z], [width * .98, .116, slope / rows + .063], tint, side * pitch)
      }
    }
    for (let i = 1; i < Math.floor(depth / .6); i++) {
      const x = -depth / 2 + i * .6
      walls.post([x, eave - .10, side * (half + .035)],
        [x, eave + .30, side * (half - .7)], .048, oldWood)
    }
  }
  if (hip) for (const g of [-1, 1]) {
    const end = g * depth / 2, apex = g * (depth / 2 - hip)
    tiles.face(palette[2], [end, eave, -half], [end, eave, half], [apex, eave + rise, 0])
    for (let i = 0; i < rows; i++) {
      const t = (i + .44) / rows
      const strip = span * t
      tiles.box([apex + g * hip * t, eave + rise * (1 - t) + .045, 0],
        [Math.hypot(rise, hip) / rows + .035, .095, strip], palette[i % palette.length], 0,
        -g * Math.atan2(rise, hip))
    }
  }
  const sections = Math.ceil((depth - hip * 2) / .39)
  const cap = (depth - hip * 2) / sections
  for (let i = 0; i < sections; i++) {
    const x = -depth / 2 + hip + i * cap
    const y = eave + rise + .055
    tiles.post([x - .022, y, 0], [x + cap, y, 0], .137, palette[(i + 3) % palette.length])
  }
}

function footing(mesh: Fixture, depth: number, width: number, bottom: number) {
  mesh.box([0, bottom * .5 - .04, 0], [depth, -bottom + .08, width], 0x88513a)
  const bays = Math.ceil(width / .57)
  for (let row = 0; row < 2; row++) {
    const y = -.17 - row * .245
    for (let i = 0; i < bays; i++) {
      const z = (i + .5) * width / bays - width / 2
      mesh.box([depth / 2 - .024, y, z], [.115, .222, width / bays - .019],
        wallStone[(i + 2 * row) % wallStone.length])
    }
  }
  mesh.box([0, -.051, 0], [depth + .09, .13, width + .09], 0xb87958)
}

function door(mesh: Fixture, x: number, z: number, width: number, h: number, color: number) {
  mesh.box([x + .009, h / 2, z], [.042, h, width], 0x243834)
  for (const side of [-1, 1]) {
    const half = width / 2
    mesh.box([x + .033, h / 2, z + side * (half / 2 + .012)], [.072, h * .96, half - .046], color)
    for (let i = 0; i < 3; i++) {
      const zz = z + side * (half * .18 + i * half * .21)
      mesh.box([x + .080, h * .5, zz], [.024, h * .88, .022], 0x284b46)
    }
    mesh.box([x + .084, h * .47, z + side * .14], [.052, .084, .046], 0xc79a55)
    mesh.box([x + .06, h * .5, z + side * (half + .035)], [.15, h + .043, .106], timber)
  }
  mesh.box([x + .067, h + .045, z], [.16, .129, width + .18], timber)
}

function shutters(mesh: Fixture, x: number, y: number, z: number, width: number, h: number) {
  mesh.box([x + .006, y, z], [.036, h, width], dark)
  mesh.box([x + .078, y - h / 2, z], [.25, .12, width + .25], oldWood)
  mesh.box([x + .072, y + h / 2, z], [.17, .10, width + .139], timber)
  mesh.box([x + .036, y, z], [.045, h, .047], oldWood)
  mesh.box([x + .042, y, z], [.047, .046, width], oldWood)
  for (const side of [-1, 1]) {
    const leaf = width * .36
    const zz = z + side * (width / 2 + leaf / 2)
    mesh.box([x + .048, y, zz], [.092, h, leaf], enamel)
    for (const dy of [-.37, .37]) {
      mesh.box([x + .104, y + dy * h, zz], [.035, .083, leaf * .88], 0x315a52)
    }
    for (let i = -1; i <= 1; i++) {
      mesh.box([x + .109, y, zz + i * leaf / 4], [.021, h * .83, .018], 0x5d8471)
    }
  }
}

export function lantern(mesh: Fixture, x: number, y: number, z: number) {
  const iron = 0x473e32
  mesh.post([x - .22, y + .36, z], [x, y + .36, z], .028, iron)
  mesh.post([x, y + .36, z], [x, y + .27, z], .023, iron)
  mesh.box([x, y + .236, z], [.27, .077, .25], iron)
  mesh.box([x, y + .06, z], [.19, .31, .17], 0xffc477)
  mesh.box([x, y - .116, z], [.238, .065, .215], iron)
  for (const zz of [-.088, .088]) {
    mesh.post([x + .099, y - .1, z + zz], [x + .099, y + .22, z + zz], .014, iron)
  }
}

export const glyphs: Record<string, number[][]> = {
  T: [[0,1,.7,1],[.35,1,.35,0]],
  A: [[0,0,.35,1,.7,0],[.13,.37,.57,.37]],
  N: [[0,0,0,1,.7,0,.7,1]],
  M: [[0,0,0,1,.35,.48,.7,1,.7,0]],
  Y: [[0,1,.35,.47,.7,1],[.35,.47,.35,0]],
  U: [[0,1,0,.19,.14,0,.56,0,.7,.19,.7,1]],
  B: [[0,0,0,1,.50,1,.67,.85,.67,.65,.5,.51,0,.51],[.5,.51,.71,.36,.71,.17,.51,0,0,0]],
  H: [[0,0,0,1],[.7,0,.7,1],[0,.51,.7,.51]],
  R: [[0,0,0,1,.51,1,.68,.84,.68,.65,.51,.52,0,.52],[.35,.52,.7,0]],
  E: [[.7,1,0,1,0,0,.7,0],[0,.51,.59,.51]],
}

function nameboard(paint: Fixture) {
  const x = 4.62, y = 2.52, z = .44
  paint.box([x, y, z], [.18, .84, 5.65], 0x624532)
  paint.box([x + .104, y, z], [.072, .706, 5.48], 0x2b554b)
  for (const edge of [-1, 1]) {
    paint.box([x + .145, y + edge * .345, z], [.032, .026, 5.4], 0xbd955c)
  }
  const size = .483
  const title = 'TANMAY UBHARE'
  for (let i = 0; i < title.length; i++) {
    const left = z + (title.length * .87 - i * 1.74) * size * .5
    for (const stroke of glyphs[title[i]] ?? []) {
      for (let k = 2; k < stroke.length; k += 2) {
        const [u, v, uu, vv] = stroke.slice(k - 2, k + 2)
        const dy = (vv - v) * size, dz = (u - uu) * size
        paint.box([x + .161, y + (v + vv - 1) * size / 2, left - (u + uu) * size / 2],
          [.044, .056, Math.hypot(dy, dz) + .041], 0xffebbe, -Math.atan2(dy, dz))
      }
    }
  }
}

function tileGeometry() {
  // Only the exposed top rim needs a bevel. All tiles share these 20 faces.
  const positions: number[] = []
  const ring = (half: number, y: number): Point[] => [
    [-half,y,-half], [-half,y,half], [half,y,half], [half,y,-half],
  ]
  const foot = ring(.5, -.5), shoulder = ring(.5, .19), crown = ring(.45, .5)
  function quad(a: Point, b: Point, c: Point, d: Point) {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    quad(foot[i], foot[next], shoulder[next], shoulder[i])
    quad(shoulder[i], shoulder[next], crown[next], crown[i])
  }
  quad(crown[0], crown[1], crown[2], crown[3])
  quad(foot[3], foot[2], foot[1], foot[0])
  const tile = new BufferGeometry()
  tile.setAttribute('position', new Float32BufferAttribute(positions, 3))
  tile.computeVertexNormals()
  return tile
}

function tileBay(placements: Placement[], from: Point, span: number, run: number, rise: number, yaw: number) {
  const pitch = Math.atan2(rise,run), slope = Math.hypot(run,rise)
  const rows=Math.ceil(slope/.54), columns=Math.ceil(span/.43)
  const step=slope/rows, width=span/columns
  for(let row=0;row<rows;row++){
    const v=(row+.40)*step
    for(let column=0;column<columns;column++){
      const u=(column+.5)*width-span/2
      const high=(column+row)%2===0
      const index=(column*7+row*11)%terracotta.length
      placements.push({
        at:at(from,yaw,[u,-v*Math.sin(pitch)+(high?.031:.018),v*Math.cos(pitch)]),
        size:[width*(high?1.02:1.12),high?.19:.118,step+.121],
        yaw,pitch,tint:terracotta[index],
      })
    }
  }
}

function boathouse(stone: Geometry, wood: Geometry, roof: Geometry, random: () => number) {
  const { x, z } = channel.jetty.boathouse
  const origin: Point = [x, 2.475, z]
  const wall = fixture(stone, origin, 0), trim = fixture(wood, origin, 0), tiles = fixture(roof, origin, 0)
  footing(wall, 6.6, 8.8, -2.03)
  // The front is panelled between structural posts. The porch has its own lean-to.
  wall.box([-.24, 1.48, 0], [5.28, 2.96, 6.96], 0xf4d9ad)
  for(const side of [-1,1]){
    wall.box([2.54,1.48,side*3.40],[.32,2.96,.16],plaster)
    wall.box([-.1,.44,side*3.49],[5.62,.87,.12],0x48726c)
  }
  wall.box([-.13, 2.94, 0], [5.74, .18, 7.05], 0xead0a7)
  for (const zz of [-3.39, -.56, 2.24, 3.39]) {
    trim.box([2.71, 1.53, zz], [.15, 3.13, .19], timber)
  }
  for (const side of [-1, 1]) {
    const flank = fixture(wood, [x, origin[1], z + side * 3.51], -side * Math.PI / 2)
    shutters(flank, 0, 1.45, -.98, 1.32, 1.18)
    shutters(flank, 0, 1.45, 1.22, .96, 1.01)
    trim.box([2.81 * side, 3.0, 0], [.166, .23, 7.25], timber)
  }
  const roofTiles: Placement[] = []
  const halfDepth=3.91, halfSpan=4.28, eave=3.09, rise=1.72
  for(const side of [-1,1]){
    const foot=side*halfSpan
    tiles.face(coastalPalette.tile,[-halfDepth,eave,foot],[halfDepth,eave,foot],
      [halfDepth,eave+rise,0],[-halfDepth,eave+rise,0])
    trim.box([0,eave-.095,foot],[halfDepth*2,.16,.18],timber)
    for(let u=-3.4;u<=3.5;u+=.58) {
      trim.post([u,eave-.11,foot],[u,eave+.18,side*(halfSpan-.74)],.054,timber)
    }
    tileBay(roofTiles,[0,eave+rise,0],halfDepth*2,halfSpan,rise,side<0?Math.PI:0)
  }
  for(const end of [-1,1]){
    const x=end*2.74
    wall.face(plaster,[x,eave,-3.48],[x,eave,3.48],[x,eave+rise-.18,0])
    for(const side of [-1,1]){
      trim.post([end*halfDepth,eave-.045,side*(halfSpan+.08)],
        [end*halfDepth,eave+rise+.018,0],.095,timber)
      trim.post([x+end*.04,eave+.09,0],[x+end*.04,eave+.75,side*1.58],.083,oldWood)
    }
    trim.post([x+end*.04,eave+.09,0],[x+end*.04,eave+rise-.14,0],.091,timber)
  }
  for(let x=-3.88,i=0;x<3.9;x+=.405,i++){
    tiles.post([x-.017,eave+rise+.035,0],[Math.min(x+.42,3.98),eave+rise+.035,0],.133,terracotta[i%terracotta.length])
  }
  // An elevated watch room gives the boathouse an asymmetric harbour silhouette.
  const towerOrigin:Point=[x-1.16,origin[1],z-1.12]
  const tower=fixture(stone,towerOrigin,0), towerWood=fixture(wood,towerOrigin,0)
  const towerRoof=fixture(roof,towerOrigin,0)
  tower.box([0,4.99,0],[2.34,2.75,2.18],0xe7bd8a)
  tower.box([0,4.96,0],[2.53,.24,2.38],0x90583a)
  tower.box([0,6.31,0],[2.54,.23,2.45],0xf3dcad)
  shutters(towerWood,1.19,5.52,0,1.17,.92)
  for (const direction of [-1,1]) {
    const side=fixture(wood,[towerOrigin[0],towerOrigin[1],towerOrigin[2]+direction*1.1],-direction*Math.PI/2)
    shutters(side,0,5.52,0,.96,.92)
  }
  for (const u of [-1.15,1.15]) for(const v of [-1.09,1.09])
    towerWood.box([u,5.56,v],[.14,1.49,.14],0x9a643d)
  gable(towerWood,towerRoof,3.08,2.92,6.39,1.04,random,1.2,seaGreenRoof)
  towerWood.post([-.39,7.44,0],[-.39,8.19,0],.051,0x6c5945)
  towerWood.post([-.39,8.13,-.51],[-.39,8.13,.54],.036,0xcd9953)
  towerWood.face(0xd19449,[-.39,8.13,.645],[-.39,8.29,.31],[-.39,7.98,.31])
  // Veranda bears on the existing laterite landing. The name is above the
  // entrance on its outer fascia where the main gable cannot occlude it.
  const porchZ = .43
  wall.box([3.39, -.083, porchZ], [1.21, .165, 5.68], 0xbf8865)
  wall.box([3.86, -.225, porchZ], [.38, .18, 5.45], 0xaf7354)
  trim.box([4.51, 2.81, porchZ], [.19, .26, 5.76], timber)
  for (const zz of [-2.19, -.75, 2.93]) {
    wall.box([3.93, .05, zz], [.271, .236, .28], 0xa76249)
    trim.post([3.93, 2.28, zz], [4.49, 2.79, zz], .069, oldWood)
    trim.post([3.93, 2.36, zz], [3.93, 2.78, zz + .38], .067, oldWood)
  }
  // Porch roof is aligned to a half-metre span/depth grid at the join.
  const porchSpan=6, porchRun=2, porchRise=.4
  tiles.face(coastalPalette.tile,[2.65,3.21,porchZ-porchSpan/2],[2.65,3.21,porchZ+porchSpan/2],
    [2.65+porchRun,3.21-porchRise,porchZ+porchSpan/2],[2.65+porchRun,3.21-porchRise,porchZ-porchSpan/2])
  tileBay(roofTiles,[2.65,3.21,porchZ],porchSpan,porchRun,porchRise,Math.PI/2)
  nameboard(trim)
  lantern(trim, 3.03, 1.91, -.55)
  lantern(trim, 3.03, 1.86, 2.22)
  return roofTiles
}

function structures(stone: Geometry, wood: Geometry, roof: Geometry, ground: Ground, random: () => number) {
  const homes = [
    { x:-22.6, z:7.3, yaw:.24, depth:4.45, width:3.75, h:1.95, rise:1.21, hip:.84, tint:0xf2ce9f, paint:0x578075 },
    { x:-25.6, z:-7.7, yaw:-.68, depth:4.82, width:3.4, h:2.28, rise:1.23, hip:0, tint:0xe6d3aa, paint:0x617a87 },
    { x:-19.7, z:-10.5, yaw:.25, depth:2.49, width:2.75, h:1.64, rise:.62, hip:0, tint:0xc3946e, paint:0x806046, shed:true },
    { x:-30.1, z:.8, yaw:-.39, depth:4.83, width:4, h:2.01, rise:1.05, hip:.44, tint:0xe7bd89, paint:0x8e5a43, workshop:true },
  ]
  for (const { x, z, yaw, depth, width, h, rise, hip, tint, paint, workshop, shed } of homes) {
    const corners = [-1, 1].flatMap(a => [-1, 1].map(b => {
      const p = at([x, 0, z], yaw, [a * depth / 2, 0, b * width / 2])
      return ground(p[0], p[2])
    }))
    const y = Math.max(ground(x, z), ...corners) + .16
    const origin: Point = [x, y, z]
    const masonry = fixture(stone, origin, yaw), trim = fixture(wood, origin, yaw), tiles = fixture(roof, origin, yaw)
    footing(masonry, depth + .14, width + .09, Math.min(...corners) - y - .28)
    masonry.box([0, h / 2, 0], [depth, h, width], tint)
    if (!hip) for (const side of [-1, 1]) {
      const a = side * depth / 2
      masonry.face(tint, [a,h,-width/2],[a,h,width/2],[a,h+rise*.73,0])
    }
    gable(trim, tiles, depth + .69, width + .79, h + .075, rise, random, hip)
    door(trim, depth / 2, width * .19, 1.03, h * .8, paint)
    shutters(trim, depth / 2, h * .59, -width * .24, .49, .51)
    const side = fixture(wood, at(origin, yaw, [.13, 0, width / 2]), yaw - Math.PI / 2)
    shutters(side, 0, h * .57, .34, .63, .63)
    masonry.box([depth / 2 + .18, -.152, .19 * width], [.51, .22, 1.3], 0xb47d5a)
    if (workshop) {
      // A repair bench with two long oars under a projecting awning.
      const front = depth / 2
      tiles.box([front + .51, 1.71, -.94], [1.22,.10,2.1], 0x678277, 0, -.18)
      trim.box([front + .45, .64, -.94], [.58,.09,1.84], oldWood)
      for (const dz of [-1.72,-.16]) {
        trim.box([front + .45, .18, dz], [.41,.91,.12], timber)
        trim.post([front,1.33,dz],[front+.88,1.58,dz],.045,timber)
      }
      for (const dx of [.32,.56]) {
        trim.post([front+dx,.72,-1.73],[front+dx,.72,-.4],.031,oldWood)
        trim.box([front+dx,.72,-.23],[.14,.066,.44],enamel)
      }
    }
    if (shed) {
      for (let i = 0; i < 8; i++) {
        side.box([.032,.8,-1.21+i*.29],[.041,1.6,.04],timber)
      }
      for (const dz of [-.47, -.88]) {
        trim.post([depth/2+.29,-.19,dz],[depth/2+.29,.37,dz],.19,oldWood)
        trim.post([depth/2+.29,.26,dz],[depth/2+.29,.31,dz],.2,dark)
      }
    }
  }

  // A small rest shelter at the top of the footpath and an open boat shed
  // at the back of the bay. Their eaves and open sides distinguish them.
  for (const { x, z, yaw, w, d, h, roofRise } of [
    { x:-15.05, z:-5.1, yaw:0, w:5.2, d:5.1, h:2.53, roofRise:1.15 },
    { x:-21.1, z:12.25, yaw:-.12, w:3.01, d:3.64, h:2.37, roofRise:1.11 },
  ]) {
    const floor = ground(x, z) + .2
    const origin: Point = [x, floor, z]
    const trim = fixture(wood, origin, yaw), wall = fixture(stone, origin, yaw), tiles = fixture(roof, origin, yaw)
    footing(wall, d, w, -.65)
    for (const u of [-d * .425, d * .425]) for (const v of [-w * .42, w * .42]) {
      trim.box([u, h / 2, v], [.16, h, .152], timber)
      trim.post([u, h - .46, v], [u * .68, h - .06, v], .052, oldWood)
    }
    trim.box([0, h - .02, w * .42], [d, .18, .16], timber)
    trim.box([0, h - .02, -w * .42], [d, .18, .16], timber)
    gable(trim, tiles, d + .57, w + .63, h, roofRise, random, roofRise < .8 ? .47 : 0)
    if (h > 2 && z>0) {
      for (let i = 0; i < 7; i++) {
        trim.box([-d / 2 + .12, h * .42, -w / 2 + (i + .5) * w / 7], [.091,h*.83,w/7-.019], oldWood)
      }
      // Upturned tender resting on two timber cradles.
      for (const px of [-.64, .68]) trim.box([px,.18,0],[.19,.36,1.37],timber)
      trim.box([0,.42,0],[2.63,.32,1.19],0x51847a)
      trim.box([0,.59,0],[1.98,.17,.84],0xdaad77)
    } else {
      trim.box([-.55, .43, 0], [.42, .09, 1.8], oldWood)
      trim.box([-.76, .77, 0], [.088, .38, 1.8], oldWood)
      for (const zz of [-.65, .65]) trim.box([-.55,.23,zz],[.32,.45,.113],timber)
      lantern(trim, .97, 1.48, -.69)
    }
  }
}

export function addHomeVillage(shore: Group) {
  const ground = groundSampler(shore)
  const random = randomSequence(8172026)
  const masonry = new Geometry(), timber = new Geometry(), roof = new Geometry()
  const tiles = boathouse(masonry, timber, roof, random)
  const { x, z } = channel.jetty.boathouse
  const facade = homeModule('plasterBay',[{at:[x+2.745,2.475,z],size:[1,1,1]}])
  const shutters = homeModule('shutterBay',[{at:[x+2.745,2.475+.92,z-1.73],size:[1,1,1]}])
  const rear = homeModule('wall',[{at:[x-2.91,2.475,z],size:[.11,2.95,3.5],yaw:Math.PI}])
  const columns = homeModule('pillarWood', [-2.19,-.75,2.93].map(offset=>({
    at:[x+3.93,2.475,z+offset], size:[.184,2.77,.184],
  })))
  const beds: Placement[] = []
  for (const [u,v,width,yaw] of [[-14.34,-6.82,1.16,-.15],[-13.83,-6.46,.85,.72],[-17.94,1.08,1.05,1.12]]) {
    const height = ground(u,v)
    if (height > 1.5) beds.push({ at:[u,height-.085,v],size:[.48,.64,width],yaw })
  }
  structures(masonry, timber, roof, ground, random)
  const roofDetail = new LOD()
  roofDetail.name = 'Boathouse roof distance detail'
  roofDetail.position.set(x,2.475,z)
  roofDetail.addLevel(shadeHomeDetail(homeModule('barrelTile',tiles)),0)
  roofDetail.addLevel(new Group(),92,.14)
  // Narrow earth paths climb past the shelter and fork uphill toward the cottages.
  for (const path of [
    [[-13.3,0],[-17.8,1.12],[-20.06,2.1],[-22.3,4.9],[-25.23,4],[-28.3,2.4]],
    [[-22.3,4.9],[-23.22,1.22],[-23.26,-2.24],[-23.41,-5.3],[-21.12,-8.26]],
  ]) {
    for (let i = 1; i < path.length; i++) {
      const [x,z] = path[i - 1], [xx,zz] = path[i]
      const dx = xx-x, dz = zz-z, count = Math.ceil(Math.hypot(dx,dz)/.35)
      const width = .37 / Math.hypot(dx,dz)
      const vertex = (t: number, side: number): Point => {
        const u = x + dx*t + side*dz*width, v = z + dz*t - side*dx*width
        return [u, ground(u,v)+.035, v]
      }
      for (let j = 0; j < count; j++) {
        masonry.face(0xb9a279, vertex(j/count,-1), vertex(j/count,1),
          vertex((j+1)/count,1), vertex((j+1)/count,-1))
      }
    }
  }
  return {
    ground,
    roofDetail,
    buildings: [
      shadeHomeDetail(facade), shadeHomeDetail(shutters), shadeHomeDetail(rear),
      shadeHomeDetail(columns), shadeHomeDetail(homeModule('hedge',beds)),
      shadeHomeDetail(masonry.build('Home foundations and plaster', true, .92)),
      shadeHomeDetail(timber.build('Home timber, shutters and nameboard', true, .74)),
      shadeHomeDetail(roof.build('Home roof tiles', true, .82, tileGeometry())),
    ],
  }
}

