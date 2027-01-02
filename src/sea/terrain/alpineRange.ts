import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MathUtils, Mesh, MeshStandardMaterial } from 'three'
import { Geometry, randomSequence, type Point } from './geometry'
import { meltwater as stream, rangeDepth, rangeRight, rangeX, rangeZ } from './alpineSculpture'
import { terrainSampler } from './terrainSampler'

// Small-scale chart symbols. The full-size landform uses the sculpted sections.
export const alpinePeaks = [
  [58,-144,13,11,13], [67,-144,18,13,21], [97,-141,30,23,36],
  [80,-127,13,12,20], [119,-126,15,11,21],
  [85,-116,9,8,14], [104,-112,8,6,12], [117,-116,9,7,14],
] as const

function meadowWeight(x: number, z: number) {
  return MathUtils.smoothstep(x, 75, 93) * (1 - MathUtils.smoothstep(x, 112, 126)) *
    MathUtils.smoothstep(z, -151, -120)
}

export function alpineHeight(x: number, z: number, shoreDistance: number, relief: number) {
  const lawn = meadowWeight(x,z)
  // Slip beneath the existing level walk and its feeder stream at the front.
  const shelf = MathUtils.lerp(8.5 + .7*relief, 7.9, MathUtils.smoothstep(z,-119,-111))
  const base = MathUtils.lerp(3.65 + 1.05*relief, shelf, lawn)
  const beach = MathUtils.smoothstep(shoreDistance, 0, 6.4 + relief)
  const saddle = 2.4 * Math.exp(-(((x-66)/16)**2 + ((z+144)/10)**2))
  return meltwaterBank(x,z,-.075 + (base + saddle)*beach,shoreDistance)
}

const foothill = new Color(0xa4ad5d)
const meadow = new Color(0x90a650)
const shale = new Color(0x797b77)
const gravel = new Color(0x998b76)

export function alpineTint(tint: Color, x: number, y: number, z: number, shoreDistance: number) {
  const lawn = meadowWeight(x,z)
  tint.lerp(foothill, MathUtils.smoothstep(shoreDistance, 1.3, 3.6))
    .lerp(meadow, lawn)
    .lerp(shale, MathUtils.smoothstep(y, 7 + 3*lawn, 12 + 3*lawn))
  const channel = streamAt(rangeDepth(z))
  if (channel) {
    const edge = Math.abs(rangeRight(x)-channel.right) - channel.width
    tint.lerp(gravel, (1-MathUtils.smoothstep(edge, .12, .85))*MathUtils.smoothstep(shoreDistance, .5, 2))
  }
}

function streamAt(x: number) {
  const i = stream.findIndex((station, index) => index > 0 && x <= station[0])
  if (i < 0 || x < stream[0][0]) return
  const [x0, z0, y0, w0] = stream[i - 1]
  const [x1, z1, y1, w1] = stream[i]
  const t = (x - x0) / (x1 - x0)
  return {
    right: MathUtils.lerp(z0, z1, t),
    y: MathUtils.lerp(y0, y1, t),
    width: MathUtils.lerp(w0, w1, t),
  }
}

function meltwaterBank(x: number, z: number, height: number, shoreDistance: number) {
  const channel = streamAt(rangeDepth(z))
  if (!channel) return height
  const edge = Math.abs(rangeRight(x) - channel.right) - channel.width
  // The upper gorge has its own bed. Blend into the sandy apron below it.
  const bed = channel.y - .64 + MathUtils.smoothstep(edge, -.42, .42) * .86
  const floor = Math.min(height,bed)
  const influence = (1 - MathUtils.smoothstep(edge, .5, 2.4)) * MathUtils.smoothstep(shoreDistance, 0, 1.25)
  return MathUtils.lerp(height, floor, influence)
}

export function alpineRunoff(seconds: { value: number }) {
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  const random = randomSequence(9674)
  const stations = [0]
  let distance = 0
  for (let segment = 1; segment < stream.length; segment++) {
    const [x0, z0, y0, w0] = stream[segment - 1]
    const [x1, z1, y1, w1] = stream[segment]
    const length = Math.hypot(rangeZ(x1) - rangeZ(x0), y1 - y0, rangeX(z1) - rangeX(z0))
    const rows = Math.ceil(length / .46)
    for (let row = segment === 1 ? 0 : 1; row <= rows; row++) {
      const t = row / rows, z = MathUtils.lerp(z0, z1, t)
      const x = MathUtils.lerp(x0, x1, t), y = MathUtils.lerp(y0, y1, t)
      // Overlap the slanted banks so the river has no exposed side edges.
      const shelf = MathUtils.smoothstep(x, 128, 134)
      const width = MathUtils.lerp(w0, w1, t) + .21 * (1-shelf)
      const start = positions.length / 3
      for (let column = 0; column <= 4; column++) {
        const u = (column + (column === 0 || column === 4 ? 0 : (random() - .5) * .5)) / 4
        const ripple = row === rows || row === 0 ? 0 : (random() - .5) * .16
        const fall = y0 - y1 > 2 ? Math.sin(Math.PI * t) : 0
        const bow = fall * 4 * u * (1-u) * (.24 + ripple)
        positions.push(rangeX(z - (u * 2 - 1) * width), y + ripple * (1-.72*shelf), rangeZ(x + bow))
        uv.push(u, distance + length * t)
        if (start && column < 4) {
          const a = start - 5 + column, b = start + column
          indices.push(a, b, a + 1, b, b + 1, a + 1)
        }
      }
    }
    distance += length
    stations.push(distance)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material = new MeshStandardMaterial({
    color: 0xffffff, side: DoubleSide, flatShading: true, roughness: .58,
    emissive: 0x104659, emissiveIntensity: .42,
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.runoffTime = seconds
    shader.vertexShader = 'varying vec2 runoffUv;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nrunoffUv = uv;')
    shader.fragmentShader = 'uniform float runoffTime;\nvarying vec2 runoffUv;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = runoffUv;
      float current = p.y - runoffTime * 2.6;
      float bank = abs(2. * p.x - 1.);
      float strands = sin(p.x * 24. + 1.2 * sin(current * 1.6 + p.x * 8.) + .7 * sin(current * 2.7));
      float rapids = sin(current * 3.6 + sin(p.x * 10.)) * .48 + strands * .52;
      float lip = ${stations[3].toFixed(3)};
      float base = ${stations[4].toFixed(3)};
      float stepPool = ${stations[7].toFixed(3)};
      float sheet = smoothstep(lip-.8, lip+.3, p.y) * (1. - smoothstep(base-.6, base+.6, p.y));
      float churn = abs(p.y - base + .42 * rapids);
      float pool = max(1. - smoothstep(.24, 1.42, churn),
                       1. - smoothstep(.1, .95, abs(p.y - stepPool + .32 * strands)));
      float eddies = .5 + .5 * sin(1.35 * current + sin(17. * p.x + current * .83));
      float foam = max(smoothstep(.76, .99, bank) * (.22 + .33*eddies),
                       smoothstep(.32, .93, rapids) * (.12 + .35*eddies));
      foam = max(foam, pool * (.68 + .32 * smoothstep(-.6, .8, rapids)));
      foam = max(foam, sheet * (.2 + .36 * smoothstep(.1, 1., strands + .6 * rapids)));
      diffuseColor.rgb *= mix(vec3(.07, .39, .43), vec3(.83, .97, 1.), foam);

      `)
  }
  const water = new Mesh(geometry, material)
  water.name = 'Alpine waterfall and meltwater stream'
  water.receiveShadow = true
  return water
}

export function alpineFoothills(terrain: Mesh) {
  const ground = terrainSampler(terrain, 48)
  const g = new Geometry()
  const random = randomSequence(86271)
  const clusters = [
    [48,-138], [56,-135], [60,-150], [68,-134], [73,-130],
    [75,-121], [79,-116], [87,-111], [94,-119], [100,-119],
    [111,-113], [116,-111], [129,-116], [130,-126], [132,-136],
    [125,-150], [112,-157], [99,-161], [82,-159], [72,-154],
  ]
  const leaves = [0x335141, 0x476e48, 0x68834d]
  for (const [cx, cz] of clusters) {
    for (const [dx,dz] of [[0,0],[-1.7,1.65],[1.35,1.95],[.75,-2.2]]) {
      const x = cx + dx + random() * .45, z = cz + dz + random() * .45
      const hit = ground(x, z)
      const channel = streamAt(rangeDepth(z))
      if (!hit || hit.point.y < 1.15 || hit.point.y > 9.5 || (hit.face?.normal.y ?? 0) < .69 ||
          (channel && Math.abs(rangeRight(x) - channel.right) < channel.width + 2)) continue
      const y = hit.point.y, h = 2.35 + random() * 1.95, turn = random() * Math.PI
      g.post([x, y - .42, z], [x, y + h * .71, z], .16, 0x715640)
      for (let tier = 0; tier < leaves.length; tier++) {
        const base = y + h * (.19 + tier * .22), tip: Point = [x, base + h * .51, z]
        const radius = h * (.28 - tier * .049)
        for (let side = 0; side < 6; side++) {
          const a = turn + side * Math.PI / 3, b = a + Math.PI / 3
          const left: Point = [x + radius * Math.cos(a), base, z + radius * Math.sin(a)]
          const right: Point = [x + radius * Math.cos(b), base, z + radius * Math.sin(b)]
          g.face(side % 3 === 0 ? leaves[Math.max(0, tier - 1)] : leaves[tier], left, tip, right)
          g.face(leaves[0], left, right, [x, base, z])
        }
      }
    }
  }
  // Small blocks breaking away from the ribs at the pool and on the scree.
  for (const [depth,right,w,h] of [
    [115.8,6.8,.85,.94], [116.3,11.1,.67,.82], [118.4,9.6,.65,.48],
    [120.3,5,.79,.65], [121.7,7,.52,.61], [119,-5,1.1,.85],
    [125,-4,.81,.71], [128.5,9,.95,.6], [129,11,.6,.54],
    [104,-30,.91,.86], [108,-23,1.28,.95], [120,-16,.72,.59],
    [130,14,.78,.7], [124,-.6,.52,.46], [128,-3.2,.61,.49],
  ]) {
    const x = rangeX(right), z = rangeZ(depth)
    const hit = ground(x,z)
    if (!hit) continue
    g.rock([x,hit.point.y-.21*h,z], [w,h,w*.85], 0x837e76, [.14,x,.28])
  }
  for (let i = 0; i < 95; i++) {
    const z = i < 30 ? rangeZ(110 + random() * 19) : -157 + random() * 46
    const channel = streamAt(rangeDepth(z))
    const x = i < 30 && channel ? rangeX(channel.right + (i % 2 ? 1 : -1) * (channel.width + .5 + random() * 2.3))
      : 48 + random() * 85
    const hit = ground(x, z)
    if (!hit || hit.point.y < .85 || hit.point.y > 10 || (hit.face?.normal.y ?? 0) < .56 || (channel && Math.abs(rangeRight(x) - channel.right) < channel.width + .3)) continue
    const width = .17 + random() * .62
    g.rock([x, hit.point.y - .12, z], [width, width * .78, width * .86],
      [0x777c7c, 0x979183, 0x626975][i % 3], [.1, random() * Math.PI, .14], i % 6)
  }
  // Small straw-coloured tufts on the open apron, batched with the pines.
  for (let i = 0; i < 140; i++) {
    const x = 51 + random() * 81, z = -154 + random() * 43
    const hit = ground(x,z), channel = streamAt(rangeDepth(z))
    if (!hit || hit.point.y < 1.4 || hit.point.y > 8 || (hit.face?.normal.y ?? 0) < .76 ||
        (channel && Math.abs(rangeRight(x)-channel.right) < channel.width + .65)) continue
    const y = hit.point.y - .09
    for (let j = 0; j < 7; j++) {
      const dz = random() - .5, dx = random() - .5
      g.face([0x88913e,0xc5b961,0xa9ad43][j%3],
        [x+dx*.4,y,z+dz*.5-.08], [x+dx,y+.23+random()*.45,z+dz], [x+dx*.4,y,z+dz*.5+.08])
    }
  }
  return g.build('Alpine conifers and scree', true)
}
