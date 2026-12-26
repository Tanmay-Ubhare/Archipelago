import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, MeshStandardMaterial,
} from 'three'
import { brass, chrome, graphite, ivory, orange, Parts, type Point, type Workshop } from './parts'

const hemp = 0xe5bc81

function cleat(parts: Parts, x: number, y: number, z: number) {
  parts.block([x, y, z], [0.067, 0.021, 0.143], 0.009, chrome, 'steel')
  for (const s of [-1, 1]) {
    parts.rod([x, y, z + s * 0.042], [x, y + 0.045, z + s * 0.044], 0.014)
  }
  parts.rod([x, y + 0.045, z - 0.11], [x, y + 0.045, z + 0.11], 0.016)
}

function pennant() {
  const segments = 8
  const geometry = new BufferGeometry()
  const cloth = new Float32Array((segments * 2 + 1) * 3)
  const index: number[] = []
  for (let i = 0; i < segments; i++) {
    const k = 2 * i
    index.push(k, k + 1, k + 2)
    if (i + 1 < segments) index.push(k + 1, k + 3, k + 2)
  }
  const position = new Float32BufferAttribute(cloth, 3).setUsage(DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setIndex(index)
  const flag = new Mesh(geometry, new MeshStandardMaterial({
    color: 0xff641e, side: DoubleSide, roughness: 0.82, flatShading: true,
  }))
  flag.name = 'Orange pennant'
  flag.position.set(-0.66, 1.422, 1.996)
  flag.frustumCulled = false
  function flutter(time: number, speed: number) {
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      const x = t * (-0.32 + 0.15 * speed + 0.062 * Math.sin(6 * time - 8 * t))
      const y = -t * (0.067 - speed * 0.065 + 0.024 * Math.cos(8 * t - time * 5))
      const z = (0.38 + speed * 0.089) * t
      position.setXYZ(2 * i, x, y + 0.132 * (1 - t), z)
      if (i < segments) position.setXYZ(2 * i + 1, x, y - 0.132 * (1 - t), z)
    }
    position.needsUpdate = true
  }
  flutter(0, 0)
  geometry.computeVertexNormals()
  return { flag, flutter }
}

export function createFittings(shop: Workshop) {
  const gear = new Parts(shop)
  const bow: Point[] = [
    [0.784, 0.691, -1.019], [0.661, 0.74, -1.53],
    [0.442, 0.787, -1.96], [0.188, 0.828, -2.235],
  ]
  for (const side of [-1, 1]) {
    const top: Point[] = []
    for (const [x, y, z] of bow) {
      const foot: Point = [x * side, y, z]
      const end: Point = [x * side * 1.036, y + 0.245, z]
      gear.rod(foot, end, 0.016)
      gear.oval(foot, [0.041, 0.022, 0.041], chrome, 'steel')
      top.push(end)
    }
    top.push([0, 1.083, -2.318])
    gear.tube(top, 0.022)
    cleat(gear, side * 0.769, 0.593, 1.992)
    const x = side * 0.716
    gear.oval([x, 0.722, -1.26], [0.055, 0.034, 0.105], graphite, 'rubber')
    gear.oval([x, 0.747, -1.26], [0.046, 0.039, 0.077], side < 0 ? 0xe33722 : 0x069865, 'enamel')
  }
  cleat(gear, 0, 0.78, -1.948)
  const rope: Point[] = []
  for (let i = 0; i <= 84; i++) {
    const r = 0.057 + 0.00195 * i
    const a = i * Math.PI / 10
    const z = -1.395 + r * Math.cos(a)
    rope.push([-0.232 + r * Math.sin(a), 0.73 - (z + 1.43) * 0.109, z])
  }
  rope.push([-0.014, 0.738, -1.603], [0, 0.78, -1.9])
  gear.tube(rope, 0.017, hemp, 'leather', 98)

  // The ladder clears the engine's swept arc to starboard.
  for (const x of [0.46, 0.755]) {
    gear.tube([[x, 0.568, 2.204], [x, 0.683, 2.236], [x, 0.691, 2.392],
      [x, 0.6, 2.498], [x, -0.18, 2.531]], 0.022)
  }
  for (const y of [-0.126, 0.11, 0.346, 0.582]) {
    const z = 2.499 + (0.58 - y) * 0.042
    gear.rod([0.46, y, z], [0.755, y, z], 0.018)
    gear.rod([0.5, y, z], [0.715, y, z], 0.026, graphite, 'rubber')
  }

  gear.rod([-0.66, 0.55, 1.996], [-0.66, 1.598, 1.996], 0.018)
  gear.oval([-0.66, 1.61, 1.996], [0.032, 0.032, 0.032], brass, 'steel')
  gear.rod([0.835, 0.617, 0.01], [0.835, 1.421, 0.208], 0.009, graphite, 'rubber')
  gear.rod([0.835, 0.61, 0.01], [0.835, 0.728, 0.037], 0.026)
  gear.oval([0.835, 1.422, 0.209], [0.017, 0.026, 0.017], ivory, 'enamel')

  const fender = new Parts(shop)
  fender.tube([[0, 0, 0], [0.131, 0.026, 0], [0.19, -0.014, 0], [0.192, -0.109, 0]],
    0.011, hemp, 'leather')
  fender.rod([0.191, -0.098, 0], [0.191, -0.397, 0], 0.069, graphite, 'rubber')
  for (const y of [-0.112, -0.39]) {
    fender.oval([0.191, y, 0], [0.069, 0.059, 0.069], graphite, 'rubber')
    fender.rod([0.191, y - 0.011, 0], [0.191, y + 0.011, 0], 0.071, orange, 'rubber')
  }
  const front = fender.build('Forward fender', [0.855, 0.653, -0.45])
  const aft = front.clone()
  aft.name = 'Aft fender'
  aft.position.set(0.859, 0.596, 1.118)
  const accessories = gear.build('Accessories')
  const { flag, flutter } = pennant()
  accessories.add(front, aft, flag)
  return { accessories, front, aft, flutter }
}
