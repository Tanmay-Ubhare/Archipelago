import { Color, MathUtils, Vector3 } from 'three'
import { labFrame } from '../world/world'

// The default camera looks along -Z. Fit the authored sections between the
// north beach and the Observatory, with positive offsets to camera right.
const summitX = 97, summitZ = -141, spacing = 1.32
export const rangeX = (right: number) => summitX + spacing * right
export const rangeZ = (depth: number) => summitZ + depth - 99
export const rangeDepth = (z: number) => 99 + z - summitZ
export const rangeRight = (x: number) => (x - summitX) / spacing

// Local Observatory coordinates shared by the creek banks and the water mesh.
export const surveyCreek = [
  [45,-59,1.35], [44.85,-57.4,1.4], [45.9,-54,1.42], [46,-50,1.8], [44.85,-47,1.99],
  [45.5,-44.1,2.22], [47.8,-41.47,2.08], [48.22,-39.33,2.34],
] as const

// Depth, offset right of the summit, surface elevation, half width.
// A single strip follows the rock cut and levels out above the shelf (8.14).
export const meltwater = [
  [106, 13, 18.5, .42], [110, 11.4, 18, 1.08], [113, 9.7, 17.65, 1.02],
  [114, 9.25, 17.3, .93], [115.4, 9, 11.8, 1.02],
  [117, 8.8, 11.4, 1.48], [119, 7, 11.1, .86], [120, 6.8, 9.98, .92],
  [122, 4.4, 9.54, 1.42], [124, 1.55, 9.16, 1.38],
  [126, .2, 8.82, 1.05], [128, -1.82, 8.51, 1.06],
  ...surveyCreek.map(([u,v,r],i) => {
    const {x,z} = labFrame.point(u,v)
    return [rangeDepth(z), rangeRight(x), 8.25 + .025*(surveyCreek.length-1-i), r/spacing]
  }),
]

// Each section is drawn across the whole range. Knots describe the
// horizontal offset, height, signed snow coverage and optional depth shift.
// Positive coverage is snow. Its zero contour cuts through the rock facets.
type Knot = [right: number, height: number, snow?: number, shift?: number]
type Section = [x: number, left: Knot[], right?: Knot[]]
const sections: Section[] = [
  [79, [[-14,0],[-9,1],[-3,1],[3,1],[7,1],[11,0]]],
  [85, [[-23,0],[-20,6],[-16,10],[-13,9],[-10,7],[-7,11],[-3,14],[2,17],[6,13],[10,14],[14,8],[19,0]]],
  // The west ridge sweeps along the narrowing headland, then turns inland
  // above the clock tower. Low boundary knots bury the toes in the grass.
  [89, [[-31,0],[-27,8],[-24,11],[-21,15],[-18,13],[-14,11],[-10,13],[-6,17],[-2,20],[3,21],[8,15],[12,17],[16,11],[21,0]]],
  [92, [[-35,0],[-31,7],[-28,12],[-26,11],[-23,17,.5],[-21,19,1],[-18,15],[-15,11],[-12,14],[-10,16],[-8,20],[-4,24],[-1,28],[2,25],[5,23],[9,19],[12,20],[16,13],[20,8],[23,0]]],
  [96, [[-37,0],[-34,6],[-31,12],[-29,15,.5],[-27,14],[-25,20,1],[-23,24,3.5],[-21,21,1.5],[-19,16],[-16,13],[-14,15],[-11,16],[-8,23],[-6,24],[-3,31,-.7],[-1,35,3],[1,36,4],[4,30,-1],[6,29,.6],[10,23],[14,18],[19,14],[23,6],[25,0]]],
  // The summit and the broken shoulders behind the two front ribs.
  [99, [[-38,0],[-35,7],[-32,10],[-30,15],[-28,13],[-26,17,-.4],[-24,20,1.2],[-22,19,.5],[-20,14],[-17,15],[-15,18,.6],[-12,17],[-9,21],[-7,28,.4,-.7],[-5,29,-2],
    [-3,33,1.8],[-1.6,37.2,4],[0,39.5,7],[1.4,37.9,5],[3,34,2],[4,31,.5],
    [6,30,1],[8,28,-1],[11,21],[13,22,.6],[16,18],[20,11],[25,1]]],
  [102, [[-36,0],[-33,5],[-30,10],[-27,9],[-24,15],[-22,14],[-20,11],[-18,13],[-14,15],[-12,18,.5],[-10,19],[-7,26,-2,.7],
    [-5.2,25,-1],[-3.4,31,.8],[-2,30,-.5],[0,34,2.7,.6],[1.5,31,.8],
    [2.4,29,-.8],[4.5,28,1.2],[6,25,-2],[9,19],[11,18,.8],[14,19,1],[17,15],[21,9],[26,1]]],
  [106, [[-30,0],[-27,4],[-24,8],[-22,7],[-20,9],[-16,12],[-14,14],[-12,15,1],[-10,17,.7],
    [-8,20,-2],[-6.5,17],[-4,26,-.8,.5],[-2,30.5,2,-.8],[-.4,28,1.3],
    [1,23,-1],[2.6,26,.5],[4.4,23],[6,20],[9,19],[11,19.5,.4]],
    [[14.5,19,.5],[16,17],[19,14],[23,8],[26,1]]],
  [110, [[-23,1],[-20,7],[-17,12],[-15,17,1],[-13,18,.8],[-12,15,.5],
    [-10,14,1],[-8,13],[-6,18],[-4.5,21],[-3,25,1,.4],[-1.8,22,-1],
    [0,19],[1.5,23,.7],[3,20],[4,16],[6,19],[8.7,18.5]],
    [[13.4,18.6],[15,20,.8],[17,18],[20,14],[23,10],[26,1]]],
  // Between these side peaks the river drops into a narrow rock basin.
  [113, [[-19,1],[-17,10],[-16,15],[-14,20,.8],[-12.8,22.5,3],[-11,19,1],
    [-9,14,-1],[-7,12],[-5,16],[-3,19],[-2,15],
    [0,18,-2,-.6],[2,15],[3.4,18],[5,16],[7.6,18]],
    [[11.7,18],[13,19,.3],[15,20,1],[17,22,2],[19,17,-1],[22,12],[25,1]]],
  [114, [[-19,1],[-17,11],[-15,16],[-13,21,2],[-11,19,2],[-10,16,1],
    [-8,11],[-6,10],[-4,15],[-2,13],[.3,16],[2,14],[4,16],[6,17.5,-3,.65],[7.5,18.6]],
    [[11,18],[12,16,-3,.4],[13,18.5],[15,21,1.3],[16.8,23.5,3.5],[18.5,20,1],[21,14],[24,7],[26,1]]],
  [115.4, [[-19,1],[-17,10],[-15,15],[-13,18,1],[-11,16,-.5],
    [-10,14,.8],[-8,10],[-7,7],[-5,10],[-3,12],[0,10],[2,13],[4,10],[5.5,14],[6.8,16,-3,.65],[7.4,13]],
    [[10.8,14],[11.6,13],[12.7,15.5,-3,.7],[14,14],[15.5,17,1],[17,19,2],[19,16,-.6],[22,11],[25,1]]],
  [117, [[-19,1],[-17,8],[-14,13],[-12,16,.4],[-10,13],[-8,9],
    [-6,7],[-3,10],[0,9],[2.4,13],[4,10],[6.2,12]],
    [[11.4,12],[13,13],[15,15,-1],[16,18,1],[18,15],[20,12],[23,8],[25,1]]],
  [119, [[-18,1],[-16,8],[-13,11],[-11,14],[-8,10],[-6,8],[-2,7],[1,9],[3,11],[5,12]],
    [[9,12],[11,13],[14,14],[17,15],[20,11],[24,1]]],
  [120, [[-18,1],[-15,7],[-12,11],[-10,13],[-8,11],[-5,7],[-2,8],[1,7],[3,9],[5,11]],
    [[8.6,11],[11,10],[14,13],[17,14],[19,10],[23,1]]],
  // Outcrops rise from the Observatory shelf and frame the lower river.
  [122, [[-17,1],[-14,7],[-12,11],[-9,15,.6],[-7,13],[-5,10],[-3,7],[1,8]],
    [[7,10],[10,11],[12,13,.5],[14,15],[17,12],[21,5],[24,1]]],
  [124, [[-16,1],[-13,8],[-11,13],[-9,17.5,2],[-7,15,1],[-5,13],[-3,9],[-1,8]],
    [[4,10],[7,11],[10,9],[13,12],[15,17.5,2.5],[17,14,-.4],[20,9],[23,1]]],
  [126, [[-15,1],[-13,6],[-11,11],[-9,14,.6],[-7,12],[-5,11],[-3,9]],
    [[3,10],[7,12],[9,11],[12,10],[16.4,12],[18,13,.7],[20,8],[24,1]]],
  [128, [[-13,1],[-11,8],[-9,10],[-7,9],[-5,8]],
    [[1,10],[4,13],[6,15],[8,12],[11,9],[13,8],[17,9],[20,7],[25,1]]],
  [129, [[-12,1],[-9,7],[-6,7],[-4,8]],
    [[.5,9],[3,12],[5,13],[8,11],[10,9],[14,8],[17,7],[21,5],[24,1]]],
  [134, [[-8,1],[-5,4]], [[1,5],[4,7],[7,7],[11,3],[16,3],[20,2],[22,1]]],
]

type Vertex = { p: Vector3, snow: number }
type Face = readonly [number,number,number]

export function appendAlpineRange(positions: number[], colors: number[], faces: Face[]) {
  const normal = new Vector3(), edge = new Vector3(), tint = new Color()
  const blue = new Color(0x566274), warm = new Color(0xb3a695)
  const ice = new Color(0xb9d0e7), white = new Color(0xfffdf6)

  function emit(a: Vector3, b: Vector3, c: Vector3, snowy: boolean) {
    const start = positions.length / 3
    // Cool shadow planes and warm granite track the same ridgelines as the snow.
    const light = MathUtils.clamp(.45 + .51 * normal.x + .16 * normal.y, 0, 1)
    if (snowy) tint.copy(ice).lerp(white, light).multiplyScalar(1.24)
    else tint.copy(blue).lerp(warm, light).multiplyScalar(.72 + .28 * MathUtils.smoothstep(a.y+b.y+c.y, 12, 45))
    positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    for (let i = 0; i < 3; i++) colors.push(tint.r,tint.g,tint.b)
    faces.push([start,start+1,start+2])
  }

  function triangle(a: Vertex, b: Vertex, c: Vertex) {
    normal.subVectors(b.p,a.p).cross(edge.subVectors(c.p,a.p)).normalize()
    const snow = a.snow > 0
    if (snow === (b.snow > 0) && snow === (c.snow > 0)) {
      emit(a.p,b.p,c.p,snow)
      return
    }
    // Rotate to put the isolated corner first, then share both cut points.
    if (snow === (b.snow > 0)) [a,b,c] = [c,a,b]
    else if (snow === (c.snow > 0)) [a,b,c] = [b,c,a]
    const ab = a.p.clone().lerp(b.p, a.snow / (a.snow-b.snow))
    const ac = a.p.clone().lerp(c.p, a.snow / (a.snow-c.snow))
    emit(a.p,ab,ac,a.snow > 0)
    emit(ab,b.p,c.p,b.snow > 0)
    emit(ab,c.p,ac,b.snow > 0)
  }

  // Choose diagonals in plan view so a tall peak stays joined to its foot.
  // Pair stream edges separately so no diagonal crosses a bend.
  function join(back: Vertex[], front: Vertex[]) {
    const span = (a: Vertex, b: Vertex) => (a.p.x-b.p.x)**2 + (a.p.z-b.p.z)**2
    let i = 0, j = 0
    while (i+1 < back.length || j+1 < front.length) {
      const a = back[i], b = front[j]
      if (j+1 === front.length || (i+1 < back.length &&
          span(b,back[i+1]) < span(a,front[j+1]))) {
        triangle(a,b,back[++i])
      } else triangle(a,b,front[++j])
    }
  }

  // Each strip shares endpoints with its neighbours. Keeping the channel
  // separate lets the side slopes have different numbers of vertices.
  type Profile = { left: Vertex[], channel: Vertex[], right: Vertex[] }
  let previous: Profile | undefined
  for (const [x,left,right] of sections) {
    function knot([offset,y,snow = -3,shift = 0]: Knot): Vertex {
      return { p: new Vector3(rangeX(offset),y,rangeZ(x+shift)), snow }
    }
    const row: Profile = { left: left.map(knot), channel: [], right: [] }
    if (right) {
      const [,centre,y,w] = meltwater.find(station => station[0] === x)!
      const bank = (sign: number) => knot([centre + sign*(w+.32), y+.33 - MathUtils.smoothstep(x,128,134)])
      const bed = (sign: number) => knot([centre + sign*(w-.29), y-.65])
      row.channel = [bank(-1), bed(-1), bed(1), bank(1)]
      row.left.push(row.channel[0])
      row.right = [row.channel[3], ...right.map(knot)]
    }
    if (previous?.channel.length) {
      join(previous.left,row.left)
      for (let i = 0; i < row.channel.length-1; i++) {
        const a = previous.channel[i], b = row.channel[i]
        const c = row.channel[i+1], d = previous.channel[i+1]
        triangle(a,b,c)
        triangle(a,c,d)
      }
      join(previous.right,row.right)
    } else if (previous) {
      join(previous.left, [...row.left, ...row.channel.slice(1,-1), ...row.right])
    }
    previous = row
  }
}
