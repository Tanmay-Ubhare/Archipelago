import { Float32BufferAttribute, InstancedMesh, Mesh, MeshDepthMaterial, Raycaster, Vector3,
  type MeshStandardMaterial } from 'three'
import type { WindUniform } from './foliage'
import { coastWind } from './coastWind'
import { Geometry, randomSequence, type Point } from './geometry'

// Only the leaf triangles carry flex. The trunks, coconuts, rocks and
// boardwalk stay rigid, even when they share the same island batch.
export class PalmGrove extends Geometry {
  private flex: number[] = []
  private wind: WindUniform

  constructor(wind: WindUniform) {
    super()
    this.wind = wind
  }

  leaf(color: number, a: Point, b: Point, c: Point, root: Point, span: number, phase: number) {
    this.face(color,a,b,c)
    for (const p of [a,b,c]) {
      const t = Math.min(1, Math.hypot(p[0]-root[0],p[2]-root[2]) / span)
      this.flex.push(t*t*span,phase)
    }
  }

  override build(name: string, shadows: boolean, roughness = .94) {
    const group = super.build(name,shadows,roughness)
    if (!this.flex.length) return group
    const leaves = group.children.find(m => m instanceof Mesh && !(m instanceof InstancedMesh))
    if (!(leaves instanceof Mesh)) throw new Error('Missing palm fronds')
    leaves.name = name + ' fronds'
    if (leaves.geometry.getAttribute('position').count * 2 !== this.flex.length) throw new Error('Unweighted palm vertices')
    leaves.geometry.setAttribute('frondFlex',new Float32BufferAttribute(this.flex,2))
    const wind = this.wind
    const bend: MeshStandardMaterial['onBeforeCompile'] = shader => {
      shader.uniforms.frondTime = wind
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 frondFlex; uniform float frondTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 downwind = vec2(${coastWind.x},${coastWind.z});
          float phase = frondTime * 1.34 - dot(position.xz,downwind) * .39;
          float gust = .072*sin(phase) + .024*sin(phase*1.83 + frondFlex.y);
          transformed.xz += downwind * frondFlex.x * gust;
          transformed.y += frondFlex.x * (.038*sin(phase + frondFlex.y) + .014*sin(phase*3.1));`)
    }
    leaves.material.onBeforeCompile = bend
    if (shadows) {
      leaves.customDepthMaterial = new MeshDepthMaterial()
      leaves.customDepthMaterial.onBeforeCompile = bend
    }
    return group
  }
}

const crowns = [
  // Long, sweeping coconut fronds, compact upright crowns and wide fans.
  { count: 11, span: 1.17, width: .76, rise: .31, drop: -.72, colors: [0x219754,0x29ba58,0x59db60,0x86e56b] },
  { count: 16, span: .87, width: .85, rise: .40, drop: -.32, colors: [0x218f4c,0x33b859,0x65db52,0xa2ed5e] },
  { count: 10, span: 1.04, width: 1.25, rise: .24, drop: -.44, colors: [0x149968,0x25bc6d,0x40cc74,0x79e68a] },
] as const

// Fold the two halves of each leaf away from its rib. Paired cuts in the
// margins leave the silhouette readable from above, even on the low fans.
function crown(g: PalmGrove, root: Point, size: number, heading: number, high: boolean) {
  const [x,y,z] = root
  const form = crowns[Math.abs(Math.round(x*13 + z*31)) % crowns.length]
  const count = high ? form.count : 8
  const random = randomSequence(Math.round(x * 323 + z * 119))
  for (let i = 0; i < count; i++) {
    const upper = i >= count * .53
    const angle = heading + 2.4 * i + random() * .24
    const cos = Math.cos(angle), sin = Math.sin(angle)
    const length = size * (high ? form.span : 1) * (.83 + .32 * random()) * (upper ? .74 : 1)
    const rise = (high ? form.rise : .25) + (upper ? .14 : 0) + .12 * random()
    const end = (high ? form.drop : .14) + (upper ? .52 : 0) + .22 * random()
    const at = (t: number, width: number): Point => {
      const u = length * t, v = length * width * form.width + .12 * length * Math.sin(angle) * t*t
      const h = end * t + 4 * t * (1 - t) * rise - Math.abs(width) * .55
      return [x + cos * u - sin * v, y + length * h, z + sin * u + cos * v]
    }
    for (const side of [-1, 1]) {
      const color = form.colors[(upper ? 2 : 0) + (side < 0 ? 1 : 0)]
      const rim = high
        ? [[0,0],[.25,.17],[.39,.21],[.34,.045,.39],[.46,.215],[.59,.21],
           [.52,.036,.59],[.66,.20],[.78,.18],[.69,.027,.78],[.85,.15],[.94,.09],[1,0]]
        : [[0,0],[.45,.18],[.72,.16],[1,0]]
      for (let k = 1; k < rim.length; k++) {
        const [a, wa, u = a] = rim[k - 1], [b, wb, v = b] = rim[k]
        const left = at(a,wa * side), right = at(b,wb * side)
        if (wa) g.leaf(color, at(u,0), left, right, root, length, angle)
        if (wb && u !== v) g.leaf(color, at(u,0), right, at(v,0), root, length, angle)
      }
    }
  }
}

export function palm(g: PalmGrove, root: Point, h: number, bearing: number, lean: number) {
  const [x,y,z] = root
  const bend = Math.sin(x*2.36 + z*5.82)
  const stem = (t: number): Point => {
    const r = lean * (t + (.16 + .29*bend) * Math.sin(t * Math.PI))
    return [x + Math.cos(bearing) * r, y + h * t, z + Math.sin(bearing) * r]
  }
  for (let j = 0; j < 5; j++) {
    const p = stem(j / 5 - .03)
    g.post(p, stem((j + 1) / 5), h * (.047 - j * .005), j % 2 ? 0x744634 : 0x85523c)
  }
  g.post(stem(-.06), stem(.11), h * .067, 0x694030)
  const top = stem(1)
  for (let j = 0; j < 3; j++) {
    const a = bearing + j * 2.1
    g.rock([top[0] + .19 * Math.cos(a), top[1] - .18, top[2] + .19 * Math.sin(a)],
      [.17,.23,.17], 0x915137, [.3,a,.18])
  }
  crown(g, top, 1.12 + h * .26, bearing, true)
}

// Plant directly on the rendered triangles, including on the steep side of
// a grassy knoll where an analytic height approximation can leave a gap.
export function islandGround(terrain: Mesh) {
  const ray = new Raycaster(new Vector3(), new Vector3(0,-1,0))
  return (x: number, z: number) => {
    ray.ray.origin.set(x, 24, z)
    return ray.intersectObject(terrain, false)[0]?.point.y
  }
}

export function dressIsland(terrain: Mesh, wind: WindUniform, palms: number[][], fans: number[][], trail: number[][] = []) {
  const g = new PalmGrove(wind)
  const ground = islandGround(terrain)
  for (const [x,z,h,bearing,lean] of palms) {
    const y = ground(x,z)
    if (y !== undefined && y > .16) palm(g, [x,y,z], h, bearing, lean)
  }
  for (const [x,z,s] of fans) {
    const y = ground(x,z)
    if (y !== undefined && y > .15) crown(g, [x,y - .06,z], s, x + z, false)
  }
  for (let j = 1; j < trail.length; j++) {
    const [x,z] = trail[j - 1], dx = trail[j][0] - x, dz = trail[j][1] - z
    const n = Math.ceil(Math.hypot(dx,dz) / .42)
    for (let k = 0; k < n; k++) {
      if ((k + j) % 7 === 0) continue
      const u = x + dx * k / n, v = z + dz * k / n
      const y = ground(u,v)
      if (y === undefined) continue
      g.box([u, y + .045, v], [1.43 + .14 * Math.sin(k * 2), .13, .32],
        [0xd7996c,0xb97d59,0xcb865e][k % 3], [0, Math.atan2(dx,dz) + .045 * Math.sin(k), 0])
    }
  }
  return g.build('Coconut grove and beach trail', true, .94)
}

export function beachClub(ground: (x: number, z: number) => { y: number } | undefined) {
  const g = new Geometry()
  for (const [x,z,angle] of [[-92,75.3,.15],[-81.3,75.9,-.45],[-70.8,74.6,.43]]) {
    const y = ground(x,z)?.y
    if (y === undefined) continue
    const at = (a: number, r: number, h: number): Point =>
      [x + Math.cos(a + angle) * r, y + h, z + Math.sin(a + angle) * r]
    g.post([x,y-.2,z],[x,y+2.98,z],.064,0x9c6541)
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, b = a + Math.PI / 4
      const color = i % 2 ? 0xfff9ea : 0x3978d6
      g.face(color,[x,y+2.97,z],at(a,.76,2.76),at(b,.76,2.76))
      g.face(color,at(a,.76,2.76),at(a,1.73,2.16),at(b,1.73,2.16),at(b,.76,2.76))
    }
    for (const side of [-1,1]) {
      const u = x + side * 1.44, v = z + .84
      const h = ground(u,v)?.y
      if (h === undefined) continue
      for (let j = 0; j < 7; j++) {
        const dx = .12 * (j - 3), color = j % 2 ? 0xfff9ea : side > 0 ? 0xe45037 : 0x488ad6
        g.box([u + dx,h+.32,v],[.12,.07,1.18],color)
        g.box([u + dx,h+.62,v-.81],[.12,.07,.8],color,[.92,0,0])
      }
      for (const dx of [-.45,.45]) {
        g.post([u+dx,h-.16,v-.62],[u+dx,h+.97,v-1.08],.05,0x905337)
        g.post([u+dx,h-.14,v+.54],[u+dx,h+.36,v+.54],.05,0x905337)
        g.post([u+dx,h+.32,v-.6],[u+dx,h+.32,v+.6],.052,0xac744f)
      }
    }
  }
  return g.build('Striped parasols and deckchairs',true)
}
