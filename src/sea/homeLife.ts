import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group,
  Mesh, MeshDepthMaterial, MeshStandardMaterial, Vector3,
} from 'three'
import { Geometry, randomSequence, type Point } from './geometry'
import type { Boundaries } from './collisions'
import type { Ground } from './homeVillage'
import { coastalPalette } from './coastalPalette'
import { coastWind } from './coastWind'

type Height = (x: number, z: number) => number
const greens = [0x386f4c, coastalPalette.leafShade, 0x60934d, coastalPalette.leafLight, 0x4d875a, 0x689b59]
const rope = 0xc39e69
export const harbourPlants = [
  [-12.95, 5.9, 1.21, 1], [-12.78,-6.9,.84,0], [-17.62, 3.88, .92, 1],
  [-19.48, 8.04, .79, 0], [-23.7, 10.06, 1.23, 0], [-24.6, -5.5, .94, 1],
  [-27.4, 4.0, 1.48, 0], [-31.6, 2.87, 1.4, 0], [-34.05,-3.95,1.8,0],
] as const

function vegetation(ground: Ground) {
  const trunk = new Geometry()
  const fronds: number[] = [], colors: number[] = [], weights: number[] = []
  const wind = { value: 0 }
  const tint = new Color()
  const random = randomSequence(17026)
  function leaflet(color: number, origin: Point, ridge: Point, edge: Point, tip: Point, weight: number) {
    tint.setHex(color)
    for (const [point, flex] of [[origin, 0], [edge, .46], [ridge, .38],
      [edge, .46], [tip, 1], [ridge, .38]] as const) {
      fronds.push(...point)
      const raised = .89 + .11 * flex
      colors.push(tint.r * raised, tint.g * raised, tint.b * raised)
      weights.push(weight + flex * .55)
    }
  }

  for (const [x, z, h, leanX, leanZ] of [
    [-14.1, 11.01, 6.03, 1.19, .78], [-19.88, 3.32, 5.75, -.48, -.58],
    [-15.0, -8.12, 7.36, 1.86, -.22], [-16.82, -9.45, 5.26, -.58, -.73],
    [-26.7, 9.52, 5.68, -.84, .41], [-30.3, -4.1, 6.2, -.27, -.89],
  ]) {
    const y = ground(x, z)
    const pieces = 15
    const joint = (t: number): Point => [x + leanX * t * t, y - .2 + h * t, z + leanZ * t * t]
    for (let i = 0; i < pieces; i++) {
      const a = joint(i / pieces), b = joint((i + 1) / pieces)
      const r = h * (.040 - .022 * i / pieces)
      trunk.post(a, b, r, i % 3 ? 0x927054 : 0x886446)
      const ring: Point = [b[0], b[1] - .025, b[2]]
      trunk.post(ring, b, r * 1.04, 0xa7825e)
    }
    const c = joint(1)
    trunk.rock([c[0], c[1] - .06, c[2]], [.27, .36, .26], 0x496443)
    for (let i = 0; i < 12; i++) {
      const a = i * 2.399 + .34 * random(), dx = Math.cos(a), dz = Math.sin(a)
      const length = h * (.33 + random() * .145)
      const arch = .53 + random() * .63
      const droop = .52 + random() * .66
      const rachis = (t: number): Point => [
        c[0] + dx * length * t + dz * t * t * .22,
        c[1] + length * (arch * Math.sin(t * 2.15) * .53 - droop * t ** 2.38),
        c[2] + dz * length * t - dx * t * t * .22,
      ]
      trunk.post(c, rachis(.1), .033, 0x738741)
      for (let j = 0; j < 12; j++) {
        const t = .09 + .072 * j
        const p = rachis(t), q = rachis(t + .049)
        const width = length * (.024 + .107 * Math.sin(Math.PI * t) ** .86)
        const root = rachis(t - .067)
        const joint: Point = [p[0] - dz * .024, p[1], p[2] + dx * .024]
        const edge: Point = [p[0] + dz * .024, p[1], p[2] - dx * .024]
        leaflet(greens[i % greens.length], root, joint, edge, q, t * .85)
        for (const side of [-1, 1]) {
          const spread = width * (1 + .24 * (random() - .5))
          const tip: Point = [p[0] - dz * side * spread + dx * .9 * spread,
            p[1] - spread * .38, p[2] + dx * side * spread + dz * .9 * spread]
          const ridge: Point = [p[0] + .55 * (tip[0] - p[0]) - dx * .068, p[1] + .014,
            p[2] + .55 * (tip[2] - p[2]) - dz * .068]
          leaflet(greens[(i + Number(side > 0) + (j % 5 === 0 ? 1 : 0)) % greens.length],
            p, ridge, q, tip, t)
        }
      }
    }
  }
  const foliage = new BufferGeometry()
  foliage.setAttribute('position', new Float32BufferAttribute(fronds, 3))
  foliage.setAttribute('color', new Float32BufferAttribute(colors, 3))
  foliage.setAttribute('flex', new Float32BufferAttribute(weights, 1))
  foliage.computeVertexNormals()
  const material = new MeshStandardMaterial({
    vertexColors: true, side: DoubleSide, roughness: .73, flatShading: true,
  })
  const bendFronds: MeshStandardMaterial['onBeforeCompile'] = shader => {
    shader.uniforms.harbourWind = wind
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float flex;\nuniform float harbourWind;')
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float gust = sin(harbourWind * 1.18 + position.x * .53 + position.z * .29);
      float flutter = sin(harbourWind * 2.1 + position.z * 2.4);
      transformed.x += flex * flex * gust * .076 * ${coastWind.x};
      transformed.y += flex * (.057 * gust + .027 * flutter);
      transformed.z += flex * .076 * gust * ${coastWind.z};
    `)
  }
  material.onBeforeCompile = bendFronds
  const crowns = new Mesh(foliage, material)
  crowns.customDepthMaterial = new MeshDepthMaterial({ side: DoubleSide })
  crowns.customDepthMaterial.onBeforeCompile = bendFronds
  crowns.name = 'Wind in the coconut crowns'
  crowns.castShadow = true
  crowns.receiveShadow = true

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

  const stems = trunk.build('Coconut trunks', true, .9)
  const plants = scrub.build('Coastal undergrowth and pottery', true, .89)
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

export function fishingSkiff(bounds: Boundaries, x = -7.53, z = 3.32, cleatHeight = 1.1, halfTurn = false) {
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
  const boat = craft.build('Moored fishing skiff', true, .74)
  boat.position.set(x,0,z)
  boat.rotation.order = 'YXZ'
  const sign = halfTurn ? -1 : 1
  boat.rotation.y = -.083 + (halfTurn ? Math.PI : 0)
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
  const cleats = [new Vector3(x+sign*1.08,cleatHeight,z-sign*1.41), new Vector3(x+sign*1.08,cleatHeight+.01,z+sign*2.41)]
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
    boat.rotation.x = reduced ? 0 : sign * .74 * Math.atan((height(x,z-1.1)-height(x,z+1.1))/2.2)
    boat.rotation.z = reduced ? 0 : sign * .66 * Math.atan((height(x+.43,z)-height(x-.43,z))/.86)+swell*.55*Math.sin(time*6.9)
    tether(bow,cleats[0],-1.25)
    tether(aft,cleats[1],1.14)
  }
  return { boat, lines, update }
}

export function addHomeLife(ground: Ground, bounds: Boundaries) {
  const { stems, plants, crowns, wind } = vegetation(ground)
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

