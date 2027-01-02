import { Color, DataUtils, Group, MathUtils, Matrix4, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector4,
  type Object3D } from 'three'
import { bakeShore, clipWaterGrid, type Coast, region, rippleMap, seabed, surfaceGrid } from './oceanFields'
import { bedFragment, bedVertex, surfaceFragment, surfaceVertex } from './oceanShaders'
import { components, offsets, waveHeight } from './waves'
import { sunDirection } from '../rendering/lighting'
import { Geometry, randomSequence, type Point } from '../terrain/geometry'
import { limestoneStart } from '../terrain/rockKit'
import { bindBeach } from './shoreBreak'
import { bakeWaterContacts } from './waterContacts'
import { slurperVortex } from '../world/geography'

export { radius, type Coast } from './oceanFields'

const oceanPalette = [0x65ffe9,0x06f6de,0x00bccc,0x0066ac,0xffffff].map(hex=>new Color(hex))

// A low, spreading colony anchored in the ledge. Tips stay below
// the deepest trough even on the highest shelf.
function coral(g: Geometry, x: number, y: number, z: number, random: () => number) {
  const warm = random() < .6
  const stem = warm ? 0xde5363 : 0x7448aa
  const bloom = warm ? 0xff946e : 0xc784fb
  const arms = 4 + Math.floor(random() * 6)
  const spread = .62 + random() * .56
  for (let i = 0; i < arms; i++) {
    const a = i * 2.4, r = (.24 + random() * .46) * spread
    const dx = Math.cos(a) * r, dz = Math.sin(a) * r
    const fork: Point = [x + dx * .53, y + .23, z + dz * .53]
    g.post([x,y,z], fork, .094, stem)
    for (const side of [-1,1]) {
      const tip: Point = [x + dx - side * dz * .23, y + .31 + random() * .1, z + dz + side * dx * .23]
      g.post(fork, tip, .065, bloom)
      g.rock(tip,[.105,.069,.105],bloom)
    }
  }
}

// Scattered broken ledges on the sea floor. Keep their top faces below
// the deepest wave trough, with no collision above the navigable water.
function reefShelves(coasts: Coast[], distance: (x: number, z: number) => number) {
  // Keep the offshore reef out of mainland draws and vice versa.
  const mainland=new Geometry(),offshore=new Geometry()
  const random = randomSequence(81372)
  const colony = randomSequence(4591)
  for (const land of coasts) {
    const g=land.x< -158?offshore:mainland
    const count = Math.round((land.rx + land.rz) * .18)
    for (let i = 0; i < count; i++) {
      const a = 2.4 * i + land.x
      const reach = 2.7 + random() * 4.6
      const x = land.x + (land.rx + reach) * Math.cos(a)
      const z = land.z + (land.rz + reach) * Math.sin(a)
      if (distance(x,z) < 2 || distance(x,z) > 11) continue
      const yaw = random() * Math.PI
      for (let j = 0; j < 6; j++) {
        const u = x + (random() - .5) * 5, v = z + (random() - .5) * 4
        const r = j ? .3 + random() * 1.16 : 1.9
        const y = -.74 - random() * .28
        g.rock([u,y,v],[r,.25,r*.75],j % 2 ? 0x149796 : 0x086e83,
          [0,yaw + .25 * random(),0],limestoneStart + (j % 4))
        if (r > .85 && distance(u,v) > 2.6 && (j === 0 || colony() < .51)) {
          const plates = Math.floor(colony() * 6)
          if (plates < 4 || colony() < .46) coral(g,u,y,v,colony)
          const start = yaw + colony() * Math.PI
          const color = colony() < .65 ? 0xff8561 : 0xbb73c9
          for (let k = 0; k < plates; k++) {
            const a = start + k * .58, size = .21 + colony() * .24
            const plate: Point = [u + r * .56 * Math.cos(a),y + .15 + .019 * k,v + r * .42 * Math.sin(a)]
            g.rock(plate,[size,.14,size * .82],k % 3 ? color : 0xffbe54,[.13,a,0])
          }
        }
      }
      if (distance(x,z) < 4) continue
      for (let j = 0; j < 4; j++) {
        const u = x + random() * 3, v = z + random() * 2
        const base: Point = [u,-1.53,v]
        for (let k = 0; k < 7; k++) {
          const a = k * 2.4, size = .34 + random() * .6
          const dx = Math.sin(a) * size, dz = Math.cos(a) * size
          const h = -1.2 + random() * .58
          g.face(0x05535b,base,[u + dx*.6 - dz*.19,h-.14,v + dz*.6 + dx*.19],
            [u + dx,h,v + dz],[u + dx*.6 + dz*.19,h-.14,v + dz*.6 - dx*.19])
        }
      }
    }
  }
  const reefs=new Group()
  reefs.add(mainland.build('Mainland coral and kelp',false),offshore.build('Circuit reef',false))
  return reefs
}

export function createWater(coasts: Coast[], low = typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4,
    staticContacts:readonly Object3D[] = []) {
  const mask = bakeShore(coasts)
  const { width, height, data } = mask.image
  const shoreAt = (i: number) => DataUtils.fromHalfFloat(data![i])
  // Match the linearly filtered shore mask without reading back GPU data.
  function shoreDistance(x: number, z: number) {
    const u = MathUtils.clamp((x - region.x) * width / region.width - .5, 0, width - 1)
    const v = MathUtils.clamp((z - region.z) * height / region.depth - .5, 0, height - 1)
    const col = Math.min(Math.floor(u), width - 2), row = Math.min(Math.floor(v), height - 2)
    const i = row * width + col
    const a = MathUtils.lerp(shoreAt(i), shoreAt(i + 1), u - col)
    const b = MathUtils.lerp(shoreAt(i + width), shoreAt(i + width + 1), u - col)
    return MathUtils.lerp(a, b, v - row)
  }
  function sample(x: number, z: number, seconds: number) {
    return waveHeight(x, z, seconds) * MathUtils.smoothstep(shoreDistance(x, z), 0, 1.2)
  }
  function vortexHeight(x: number, z: number) {
    const distance = Math.hypot(x - slurperVortex.x, z - slurperVortex.z)
    return slurperVortex.depth * (MathUtils.smoothstep(distance, 0, slurperVortex.radius) - 1)
  }
  const ripples = rippleMap()
  const contacts = bakeWaterContacts(staticContacts,low)
  const { geometry, cell } = surfaceGrid(low)
  const time = { value: 0 }
  const hull = { value: new Vector4() }
  const worldToBoat = { value: new Matrix4() }
  const waveScale = { value: 1 }
  const shoreRegion = new Vector4(region.x, region.z, region.width, region.depth)
  const shared = { seconds: time, ripples: { value: ripples }, sun: { value: sunDirection } }
  const defines = low ? { LOW_WATER: 1 } : {}
  const surface = new ShaderMaterial({
    vertexShader: surfaceVertex, fragmentShader: surfaceFragment, defines,
    lights: true, fog: true, transparent: true,
    uniforms: {
      ...UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]), ...shared,
      shore: { value: mask }, contacts: { value: contacts }, hull, worldToBoat,
      oceanPalette: { value: oceanPalette },
      components: { value: components }, offsets: { value: offsets }, waveScale,
      region: { value: shoreRegion },
    },
  })
  surface.addEventListener('dispose', () => {
    mask.dispose()
    ripples.dispose()
    contacts.dispose()
  })
  const water = new Mesh(geometry, surface)
  clipWaterGrid(water, components.reduce((sum,w) => sum + Math.abs(w.w), slurperVortex.depth + .01))
  water.name = 'Lagoon'
  water.receiveShadow = true
  // Blend over opaque sand and submerged fittings, before glass and wake.
  water.renderOrder = -1
  const {floor,banks} = seabed(mask)
  const sand = new Mesh(floor, new ShaderMaterial({
    vertexShader: bedVertex, fragmentShader: bedFragment, fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), ...shared }, defines,
  }))
  sand.name = 'Submerged sand'
  for (const bank of banks) sand.add(new Mesh(bank, sand.material))
  const mesh = new Group()
  mesh.add(sand, reefShelves(coasts, shoreDistance), water)
  return {
    bindBeach: (objects: readonly Object3D[]) => bindBeach(objects, surface.uniforms),
    mesh, sample: (x: number, z: number, seconds: number) => sample(x, z, seconds) + vortexHeight(x, z),
    shoreline: { texture: mask, region: shoreRegion, distance: shoreDistance },
    heightAt(x: number, z: number) {
      const distance = Math.hypot(x - hull.value.x, z - hull.value.y)
      return sample(x, z, time.value) * waveScale.value * (1 - MathUtils.smoothstep(distance, 48, 56)) + vortexHeight(x, z)
    },
    update(seconds: number, launch: Group, reduced = false, visual = launch) {
      time.value = seconds
      waveScale.value = reduced ? 0 : 1
      visual.updateWorldMatrix(true, false)
      worldToBoat.value.copy(visual.matrixWorld).invert()
      const { x, z } = launch.position
      const angle = launch.rotation.y
      water.position.set(Math.round(x / cell) * cell, 0, Math.round(z / cell) * cell)
      hull.value.set(x, z, Math.cos(angle), -Math.sin(angle))
    },
  }
}
