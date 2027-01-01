import {
  BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshStandardMaterial, Vector3,
} from 'three'
import { Geometry, randomSequence, type Point } from '../../terrain/geometry'
import type { Boundaries } from '../../navigation/collisions'
import type { Ground } from './homeVillage'
import { coastalPalette } from '../../rendering/coastalPalette'
import { coastWind } from '../../vegetation/coastWind'
import { TreeGroveBuilder, type TreeType } from '../../vegetation/treeKit'
import { GroundCoverBuilder, patchDensity } from '../../vegetation/groundCover'
import { oliveGrassPalette } from '../../vegetation/grass'
import { palm, PalmGrove } from '../../vegetation/tropical'
import { homeCoast } from '../../world/world'

type Height = (x: number, z: number) => number
const greens = [...oliveGrassPalette, 0x7d8f3d]
const rope = 0xc39e69
export const harbourPlants = [
  [-12.95, 5.9, 1.21, 1], [-12.78,-6.9,.84,0], [-17.62, 3.88, .92, 1],
  [-19.48, 8.04, .79, 0], [-23.7, 10.06, 1.23, 0], [-24.6, -5.5, .94, 1],
  [-27.4, 4.0, 1.48, 0], [-31.6, 2.87, 1.4, 0], [-34.05,-3.95,1.8,0],
] as const

function vegetation(ground: Ground, low: boolean) {
  const grove = new TreeGroveBuilder(low)
  const cover = new GroundCoverBuilder(low)
  const wind = { value: 0 }
  const random = randomSequence(17026)

  const palms = new PalmGrove(wind)
  const homeTrees: readonly [number, number, number, TreeType, number][] = [
    [-14.3, 11.1, 6.2, 'tall', 0],
    [-19.8, 3.3, 5.8, 'wide', 1],
    [-15.2, -8.1, 7.1, 'tall', 0],
    [-17.2, -9.8, 5.3, 'young', 2],
    [-26.5, 9.6, 5.8, 'wide', 1],
    [-30.2, -4.1, 6.1, 'tall', 3],
    [-21.2, -4.2, 5.1, 'young', 0],
    [-23.8, 12.1, 4.6, 'wide', 2],
  ]
  for (let i = 0; i < homeTrees.length; i++) {
    const [x, z, h, type, hueOffset] = homeTrees[i]
    const y = ground(x, z)
    if (y > 0 && type !== 'wide') palm(palms, [x,y,z], h, i * 2.16, 1.4)
    else if (y > 0) grove.add(x, y - .06, z, h, type, 1700 + i * 73, hueOffset)
  }

  for (const [x, z, scale, palette] of [
    [-13.0, 3.55, .78, 1],
    [-13.1, 8.8, .95, 3],
    [-13.2, -5.6, .88, 0],
    [-14.6, -2.0, .82, 1],
    [-18.6, 4.5, .92, 2],
    [-19.3, -6.2, .90, 1],
    [-23.6, 9.9, 1.05, 0],
    [-27.2, 4.0, 1.12, 3],
    [-32.5, 2.4, 1.02, 1],
    [-33.6, -3.5, 1.15, 0],
    [-28.2, -9.6, .95, 2],
    [-18.0, 12.2, .88, 1],
    [-14.4, -10.8, .85, 3],
    [-24.2, -12.4, 1.02, 0],
  ] as const) {
    const y = ground(x, z)
    if (y > 1.2) cover.bush([x, y - .04, z], scale, palette, random)
  }

  const builtGrove = grove.build('Home harbour trees', wind, true)
  const crowns = builtGrove.group

  const scrub = new Geometry()
  for (const [x, z, spread, flowers] of harbourPlants) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4
      const px = x + Math.cos(a) * random() * spread
      const pz = z + Math.sin(a) * random() * spread
      const y = ground(px, pz)
      if (y < .95) continue
      const length = .21 + .37 * random()
      const start: Point = [px, y - .025, pz]
      for (let j = 0; j < 6; j++) {
        const a = j * 2.4 + i, dx = Math.cos(a), dz = Math.sin(a)
        const span = length * (.46 + random() * .53)
        const tip: Point = [px + span * dx, y + length * (.5 + .45 * random()), pz + span * dz]
        const ridge: Point = [px + span * dx * .46, y + length * .72, pz + span * dz * .46]
        const width = span * (i % 3 ? .17 : .30)
        for (const s of [-1, 1]) {
          const blade: Point = [ridge[0] - dz * width * s, ridge[1] - length * .1, ridge[2] + dx * width * s]
          scrub.face(greens[(i + j + (s > 0 ? 2 : 0)) % greens.length], start, blade, tip, ridge)
        }
        if (flowers && i % 4 === 1 && j % 2) {
          scrub.rock(tip, [.058, .043, .05], i % 2 ? 0xd18f66 : 0xf4d999)
        }
      }
    }
  }
  // Terracotta water pot and a planted earthen vessel at the porch step.
  for (const [x, z, scale, planted] of [[-12.14,-5.2,1.2,0],[-11.74,3.25,.94,1]]) {
    const y = Math.max(ground(x, z), 2.36)
    scrub.rock([x,y+.22*scale,z],[.24*scale,.29*scale,.24*scale],0xad644c)
    scrub.post([x,y+.35*scale,z],[x,y+.47*scale,z],.126*scale,0x824738)
    scrub.ring([x,y+.47*scale,z],[.126*scale,.126*scale,.13],0xc18360,[Math.PI/2,0,0])
    if (planted) for (let i = 0; i < 7; i++) {
      const a = i * 2.4
      const stem: Point = [x,y+.42*scale,z]
      const tip: Point = [x+.22*Math.cos(a),y+.62+.05*(i%3),z+.22*Math.sin(a)]
      scrub.face(greens[i % greens.length],stem,[tip[0]+.07,y+.68,tip[2]],tip)
    }
  }

  const stems = builtGrove.trunks
  stems.add(palms.build('Village palms', true))
  const { x: hx, z: hz, outline } = homeCoast
  // Clear of docks, steps, boathouse, cottages and earth paths.
  const clearZone = (px: number, pz: number) => {
    if (px > -12.7 && Math.abs(pz) < 2.6) return true
    if (Math.abs(px + 16.2) < 3.4 && Math.abs(pz - 5.86) < 4.1) return true
    if (Math.abs(px + 15.05) < 2.8 && Math.abs(pz + 5.1) < 2.8) return true
    if (px > -19 && px < -11.8 && Math.abs(pz - 3.55 - .17 * (px + 14)) < 1.1) return true
    if (Math.hypot(px + 22.3, pz - 4.9) < 1.2 || Math.hypot(px + 16.6, pz) < 1.3) return true
    return false
  }
  for (let i = 0; i < outline.length; i++) {
    const [ox, oz] = outline[i]
    for (const r of [.83, .87]) {
      const gx = hx + (ox - hx) * r + (random() - .5) * .35
      const gz = hz + (oz - hz) * r + (random() - .5) * .35
      if (clearZone(gx, gz)) continue
      const gy = ground(gx, gz)
      if (gy > 1.68) {
        cover.grass.clump([gx, gy - .02, gz], .82 + random() * .5, random, low ? 1 : 2)
        if (i % 4 === 0 && random() < .55) cover.fern([gx + .2, gy - .02, gz - .2], .75 + random() * .35, random)
      }
    }
  }
  // Patchy ferns, spiky grass, and small flowers across the village slopes.
  for (let gx = -34; gx <= -12; gx += 1.6) {
    for (let gz = -13; gz <= 13; gz += 1.6) {
      const px = gx + (random() - .5) * 1.1
      const pz = gz + (random() - .5) * 1.1
      if (clearZone(px, pz)) continue
      const gy = ground(px, pz)
      if (gy < 1.5) continue
      const p = patchDensity(px, pz)
      if (p < .38) continue
      if (random() < (low ? .25 : .42) * p) cover.grass.clump([px, gy - .02, pz], .76 + random() * .42, random, low ? 1 : 2)
      if (random() < (low ? .14 : .28) * p) cover.fern([px + .25, gy - .02, pz - .15], .72 + random() * .42, random)
      if (random() < (low ? .12 : .25) * p) cover.flower([px - .2, gy - .01, pz + .2], .85 + random() * .4, random)
    }
  }
  const plants = new Group()
  plants.add(scrub.build('Coastal undergrowth and pottery', true, .89), cover.build('Home ground cover', wind, true))
  return { stems, plants, crowns, wind }
}

function mooringFlag(ground: Ground) {
  const base: Point = [-19.15,ground(-19.15,8.92),8.92]
  const post = new Geometry()
  post.post(base, [base[0],base[1]+3.4,base[2]], .056, 0x76543b)
  post.rock([base[0],base[1]+3.43,base[2]],[.083,.081,.084],0xac8259)
  const mast = post.build('Village flagpole', true)
  const geometry = new BufferGeometry()
  const segments = 8
  const positions = new Float32Array((segments + 1) * 2 * 3)
  const index: number[] = []
  for (let i = 0; i < segments; i++) {
    const a = i * 2
    index.push(a,a+1,a+2,a+1,a+3,a+2)
  }
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  const flag = new Mesh(geometry, new MeshStandardMaterial({ color: 0xbd694c, side: DoubleSide, roughness: 1 }))
  flag.name = 'Small signal flag'
  flag.position.set(base[0],base[1]+3.22,base[2])
  flag.frustumCulled = false
  function update(time: number) {
    const p = flag.geometry.getAttribute('position')
    for (let i = 0; i <= segments; i++) {
      const u = i / segments
      const billow = u * (.058 * Math.sin(time * 3.1 - 5 * u) + .026 * Math.sin(time * 4.6 - 12 * u))
      const x=u*.75*coastWind.x-billow*coastWind.z
      const z=u*.75*coastWind.z+billow*coastWind.x
      p.setXYZ(i*2,x,-u*.10+billow,z)
      p.setXYZ(i*2+1,x,-.45+u*.197+billow,z)
    }
    p.needsUpdate = true
    geometry.computeVertexNormals()
  }
  return { mast, flag, update }
}

function hangingNet() {
  const cord = new Geometry()
  const point = (u: number, v: number): Point => [
    .065 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v),
    -.22 * Math.sin(Math.PI * u) - .82 * v * Math.sin(Math.PI * u) ** .39,
    1.38 * u,
  ]
  for (let j = 0; j <= 5; j++) {
    for (let i = 0; i < 12; i++) {
      const a = point(i / 12, j / 5)
      cord.post(a, point((i + 1) / 12, j / 5), j === 0 ? .019 : .008, j === 0 ? rope : 0x6c8572)
      if (j < 5 && i > 0) {
        cord.post(a, point(i / 12, (j + 1) / 5), .008, 0x6c8572)
      }
    }
  }
  for (let i = 1; i < 12; i += 2) {
    cord.rock(point(i / 12, 1), [.034, .041, .042], i % 3 ? 0xb87a4b : 0xe1b785)
  }
  const net = cord.build('Fishing net on the veranda', true, .97)
  net.position.set(-11.43,4.57,-5.09)
  return net
}

export function fishingSkiff(bounds: Boundaries, x = -7.53, z = 3.32, cleatHeight = 1.1, halfTurn = false, alongPier = false) {
  const craft = new Geometry()
  // Narrow painted plank-built hull. The skiff sits in the pocket behind
  // the jetty, away from the approach and the launch berth.
  const stations = [
    [-1.51,.026,.35], [-1.19,.337,.24], [-.69,.517,.18],
    [.29,.566,.15], [.92,.414,.16], [1.29,.251,.20],
  ] as const
  const sections = stations.map(([z,w,y]) => ([-1, 1].map(side => [
    [side * w * .18,-.265,z], [side * w * .73,-.18,z],
    [side * w,-.047,z], [side * w * 1.02,y,z],
    [side * w * .89,y-.052,z], [side * w * .75,-.096,z],
  ]) as Point[][]))
  const strakes = [0x315b5d, 0x508878, 0xbc694c, 0xe4ba79, 0x9e714a]
  for (let i = 0; i < sections.length - 1; i++) {
    for (const side of [0, 1]) {
      const a = sections[i][side], b = sections[i + 1][side]
      for (let k = 0; k < 5; k++) craft.face(strakes[k], a[k], a[k+1], b[k+1], b[k])
      craft.post(a[3],b[3],.039,0xd4ae74)
    }
    craft.face(0x77533a, sections[i][0][5],sections[i][1][5],
      sections[i+1][1][5],sections[i+1][0][5])
  }
  for (const end of [0, stations.length-1]) {
    const [a,b] = sections[end]
    craft.face(0x528779,a[0],a[3],b[3],b[0])
  }
  for (const z of [-.61,.29,.92]) {
    craft.beveledBox([0,.098,z],[z > .9 ? .75 : 1.02,.077,.28],0xc19865)
  }
  for (const z of [-.53,.54]) {
    craft.post([.51,.09,z],[.54,-.06,z],.053,0x494b41)
  }
  craft.box([.14,.16,.99],[.21,.15,.24],0x935a43)
  if(alongPier){
    for(const s of [-1,1]){
      craft.post([s*.09,.26,-.35],[s*1.46,.085,.74],.035,0x9d6238)
      craft.beveledBox([s*1.57,.071,.84],[.48,.046,.14],0xb7814e,[0,-s*.69,0])
    }
  }
  const boat = craft.build('Moored fishing skiff', true, .74)
  boat.position.set(x,0,z)
  boat.rotation.order = 'YXZ'
  const sign = halfTurn ? -1 : 1
  boat.rotation.y = alongPier ? Math.PI/2 : -.083 + (halfTurn ? Math.PI : 0)
  const hullEdge = sections.map(([left]) => left[3])
    .concat(sections.map(([,right]) => right[3]).reverse())
  bounds.outline(hullEdge.map(([side, , along]) => {
    const point = new Vector3(side, 0, along).applyEuler(boat.rotation).add(boat.position)
    return [point.x, 0, point.z]
  }))
  const lines = new Group()
  lines.name = 'Skiff mooring lines'
  const cable = new CylinderGeometry(.014,.014,1,6)
  const hemp = new MeshStandardMaterial({color:rope,roughness:1})
  const bow = new Mesh(cable, hemp), aft = new Mesh(cable, hemp)
  lines.add(bow,aft)
  const up = new Vector3(0,1,0), a = new Vector3(), span = new Vector3()
  const cleats = alongPier ? [new Vector3(x-1.36,cleatHeight,z-1.29),new Vector3(x+1.43,cleatHeight,z-1.29)] : [new Vector3(x+sign*1.08,cleatHeight,z-sign*1.41), new Vector3(x+sign*1.08,cleatHeight+.01,z+sign*2.41)]
  function tether(mesh: Mesh, end: Vector3, z: number) {
    a.set(.21,.195,z).applyEuler(boat.rotation).add(boat.position)
    span.subVectors(end,a)
    mesh.position.copy(a).addScaledVector(span,.5)
    mesh.scale.y = span.length()
    mesh.quaternion.setFromUnitVectors(up,span.normalize())
  }
  let swell=0
  function update(height: Height, reduced: boolean,time=0,dt=0,wake=0) {
    swell+= (Math.max(wake,swell*.91)-swell)*(1-Math.exp(-dt*6))
    if(reduced)swell=0
    const wave = reduced ? 0 : height(x,z)
    boat.position.y = wave - .011
    if(alongPier){
      boat.rotation.x=reduced?0:.74*Math.atan((height(x-1.1,z)-height(x+1.1,z))/2.2)
      boat.rotation.z=reduced?0:.66*Math.atan((height(x,z-.43)-height(x,z+.43))/.86)
    }else{
      boat.rotation.x = reduced ? 0 : sign * .74 * Math.atan((height(x,z-1.1)-height(x,z+1.1))/2.2)
      boat.rotation.z = reduced ? 0 : sign * .66 * Math.atan((height(x+.43,z)-height(x-.43,z))/.86)+swell*.55*Math.sin(time*6.9)
    }
    tether(bow,cleats[0],-1.25)
    tether(aft,cleats[1],1.14)
  }
  return { boat, lines, update }
}

export function addHomeLife(ground: Ground, bounds: Boundaries, low = false) {
  const { stems, plants, crowns, wind } = vegetation(ground, low)
  const pennant = mooringFlag(ground)
  const net = hangingNet()
  const skiff = fishingSkiff(bounds)
  return {
    obstacles: [stems],
    objects: [plants, crowns, pennant.mast, pennant.flag, net, skiff.boat, skiff.lines],
    update(time: number, height: Height, reduced: boolean) {
      const seconds = reduced ? 0 : time
      wind.value = seconds
      pennant.update(seconds)
      net.rotation.z = .036 * Math.sin(seconds * 1.32)
      net.rotation.y = .024 * Math.sin(seconds * 1.17)
      skiff.update(height,reduced)
    },
  }
}

