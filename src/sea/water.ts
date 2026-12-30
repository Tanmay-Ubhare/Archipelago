import { Color, DataUtils, Group, MathUtils, Matrix4, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector4,
  type Object3D } from 'three'
import { bakeShore, type Coast, region, rippleMap, seabed, surfaceGrid } from './oceanFields'
import { bedFragment, bedVertex, surfaceFragment, surfaceVertex } from './oceanShaders'
import { components, offsets, waveHeight } from './waves'
import { sunDirection, sunTint } from './lighting'
import { bakeWaterContacts } from './waterContacts'

export { radius, type Coast } from './oceanFields'

const oceanPalette = [0x60f3e1,0x3fe3d0,0x1fb5c4,0x1598ae,0xffffff].map(hex=>new Color(hex))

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
      sunTint: { value: sunTint },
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
  water.name = 'Lagoon'
  water.receiveShadow = true
  // Blend over opaque sand and submerged fittings, before glass and wake.
  water.renderOrder = -1
  const sand = new Mesh(seabed(mask), new ShaderMaterial({
    vertexShader: bedVertex, fragmentShader: bedFragment, fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), ...shared }, defines,
  }))
  sand.name = 'Submerged sand'
  const mesh = new Group()
  mesh.add(sand, water)
  return {
    mesh, sample, shoreline: { texture: mask, region: shoreRegion, distance: shoreDistance },
    heightAt(x: number, z: number) {
      const distance = Math.hypot(x - hull.value.x, z - hull.value.y)
      return sample(x, z, time.value) * waveScale.value * (1 - MathUtils.smoothstep(distance, 48, 56))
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
