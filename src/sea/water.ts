import { DataUtils, Group, MathUtils, Matrix4, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, Vector4 } from 'three'
import { channel } from './world'
import { bakeShore, type Coast, region, rippleMap, seabed, surfaceGrid } from './oceanFields'
import { bedFragment, bedVertex, surfaceFragment, surfaceVertex } from './oceanShaders'
import { components, offsets, waveHeight } from './waves'
import { sunDirection, sunTint } from './lighting'

export { radius, type Coast } from './oceanFields'

export function createWater(coasts: Coast[], low = typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 4) {
  const mask = bakeShore(coasts)
  const { width, height, data } = mask.image
  const shoreAt = (i: number) => DataUtils.fromHalfFloat(data![i])
  // Match the linearly filtered shore mask without reading back GPU data.
  function sample(x: number, z: number, seconds: number) {
    const u = MathUtils.clamp((x - region.x) * width / region.width - .5, 0, width - 2)
    const v = MathUtils.clamp((z - region.z) * height / region.depth - .5, 0, height - 2)
    const i = Math.floor(v) * width + Math.floor(u)
    const a = MathUtils.lerp(shoreAt(i), shoreAt(i + 1), u % 1)
    const b = MathUtils.lerp(shoreAt(i + width), shoreAt(i + width + 1), u % 1)
    return waveHeight(x, z, seconds) * MathUtils.smoothstep(MathUtils.lerp(a, b, v % 1), 0, 1.2)
  }
  const ripples = rippleMap()
  const { geometry, cell } = surfaceGrid(low)
  const time = { value: 0 }
  const hull = { value: new Vector4() }
  const worldToBoat = { value: new Matrix4() }
  const waveScale = { value: 1 }
  const shared = { seconds: time, ripples: { value: ripples }, sun: { value: sunDirection } }
  const defines = low ? { LOW_WATER: 1 } : {}
  const surface = new ShaderMaterial({
    vertexShader: surfaceVertex, fragmentShader: surfaceFragment, defines,
    lights: true, fog: true, transparent: true,
    uniforms: {
      ...UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]), ...shared,
      shore: { value: mask }, hull, worldToBoat,
      sunTint: { value: sunTint },
      components: { value: components }, offsets: { value: offsets }, waveScale,
      region: { value: new Vector4(region.x, region.z, region.width, region.depth) },
      markers: { value: new Vector4(channel.halfWidth, channel.gates[0], channel.gates[1], 0) },
    },
  })
  surface.addEventListener('dispose', () => {
    mask.dispose()
    ripples.dispose()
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
    mesh, sample,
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
