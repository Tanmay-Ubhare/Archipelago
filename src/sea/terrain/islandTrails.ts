import { CatmullRomCurve3, DataTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Vector3 } from 'three'
import type { Coast } from '../water/oceanFields'

// Bake in horizontal metres so the trail follows the actual terrain, even
// on a steep shoulder. The same footprint keeps planting off the path.
export function islandTrail(land: Coast, nodes: [number, number][]) {
  const curve = new CatmullRomCurve3(nodes.map(([x,z]) => new Vector3(x,0,z)))
  const size = 512, span = 2.5 * Math.max(land.rx, land.rz)
  const scale = size / span
  const u = (x: number) => (x - land.x) * scale + size * .5
  const v = (z: number) => (z - land.z) * scale + size * .5
  const distance = new Float32Array(size * size).fill(5)
  const radius = Math.ceil(scale * 4)
  for (const point of curve.getSpacedPoints(Math.ceil(curve.getLength() * scale))) {
    const cx = u(point.x), cz = v(point.z)
    for (let j = Math.max(0, Math.floor(cz) - radius); j < Math.min(size, cz + radius); j++) {
      for (let i = Math.max(0, Math.floor(cx) - radius); i < Math.min(size, cx + radius); i++) {
        const index = j * size + i
        const dx = i + .5 - cx, dz = j + .5 - cz
        distance[index] = Math.min(distance[index], Math.sqrt(dx*dx + dz*dz) / scale)
      }
    }
  }
  const pixels = new Uint8Array(size * size * 4)
  for (let k = 0; k < distance.length; k++) {
    const x = (k % size) / scale, z = Math.floor(k / size) / scale
    const edge = distance[k] / (land.rz < 12 ? .67 : 1) + .09 * Math.sin(2*x + z) + .06 * Math.cos(3*z - x)
    const patch = Math.sin(x*.38 + z*.25 + Math.cos(z*.64)) * Math.cos(z*.53 - x*.25)
      + .38 * Math.sin(z*1.41 + Math.cos(x*1.23)) + .15 * Math.cos(x*3.65 + z*2.48)
    const tint = edge < .8 ? 0xf4cb88 : edge < .97 ? 0xc69255 : edge < 1.24 ? 0x92bf54 :
      patch > .63 ? 0x5eb358 : patch < -.51 ? 0x3ea254 : 0x4daa53
    pixels[4*k] = tint >> 16
    pixels[4*k+1] = tint >> 8
    pixels[4*k+2] = tint
    pixels[4*k+3] = 255
  }
  // Non-grass loops sample a white corner and retain their vertex tint.
  pixels.fill(255, 0, 4)
  const map = new DataTexture(pixels, size, size)
  map.colorSpace = SRGBColorSpace
  map.generateMipmaps = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.needsUpdate = true
  return {
    map,
    uv: (x: number, z: number) => [u(x)/size, v(z)/size],
    distance: (x: number, z: number) => distance[Math.floor(v(z))*size + Math.floor(u(x))] ?? 5,
  }
}
