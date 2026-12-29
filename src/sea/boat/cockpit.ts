import { MathUtils } from 'three'
import { brass, chrome, graphite, ivory, orange, Parts, type Point, walnut, type Workshop } from './parts'

const saddle = 0xc68a41
const bolster = 0xad6b36
const piping = 0xe1ad65

export function createInterior(shop: Workshop) {
  const seats = new Parts(shop)
  // Low transverse benches leave a clear passenger well and room below the helm.
  for (const [z, width, backHeight] of [[0.08, 1.27, 0.25], [1.46, 1.38, 0.28]]) {
    for (const x of [-0.43, 0.43]) {
      seats.block([x, 0.273, z], [0.18, 0.23, 0.41], 0.026, walnut, 'timber')
    }
    seats.block([0, 0.377, z], [width, 0.081, 0.49], 0.029, walnut, 'timber')
    seats.block([0, 0.463, z - 0.018], [width, 0.123, 0.47], 0.058, saddle, 'leather')
    const backY = 0.493 + backHeight / 2
    seats.block([0, backY, z + 0.218], [width, backHeight, 0.135], 0.061,
      bolster, 'leather', [0.12, 0, 0])
    seats.block([0, backY, z + 0.164], [width - 0.048, backHeight - 0.036, 0.104], 0.05,
      saddle, 'leather', [0.12, 0, 0])
    seats.rod([-width / 2 + 0.067, backY + backHeight / 2 - 0.033, z + 0.244],
      [width / 2 - 0.067, backY + backHeight / 2 - 0.033, z + 0.244], 0.006, piping, 'leather')
    for (const x of [-width / 6, width / 6]) {
      seats.rod([x, 0.524, z - 0.186], [x, 0.524, z + 0.08], 0.003, bolster, 'leather')
    }
  }

  // A four-band life ring clipped inside the port gunwale.
  const center: Point = [-0.68, 0.42, 0.9]
  seats.ring(center, 0.165, 0.049, orange, 'rubber', [0, Math.PI / 2, 0])
  for (const sign of [-1, 1]) {
    const y = center[1] + sign * 0.165
    const z = center[2] + sign * 0.165
    seats.rod([-0.68, y, 0.869], [-0.68, y, 0.931], 0.051, ivory, 'rubber')
    seats.rod([-0.68, 0.389, z], [-0.68, 0.451, z], 0.051, ivory, 'rubber')
  }
  seats.block([-0.726, 0.586, 0.9], [0.088, 0.049, 0.07], 0.01, chrome, 'steel')
  return seats.build('Interior')
}

export function createConsole(shop: Workshop) {
  const dash = new Parts(shop)
  dash.block([0, 0.456, -0.774], [1.37, 0.575, 0.316], 0.056, ivory, 'enamel')
  dash.block([0, 0.69, -0.575], [1.394, 0.233, 0.165], 0.037, walnut, 'timber')
  dash.block([0, 0.795, -0.713], [1.48, 0.058, 0.419], 0.026, 0x9f5431, 'timber')
  dash.block([-0.373, 0.68, -0.486], [0.438, 0.145, 0.022], 0.01, 0xac683d, 'timber')
  dash.rod([-0.43, 0.71, -0.469], [-0.32, 0.71, -0.469], 0.012, brass)
  for (const [x, radius, angle] of [[0.13, 0.049, -35], [0.337, 0.076, 43], [0.54, 0.049, 75]]) {
    const y = 0.705
    dash.rod([x, y, -0.501], [x, y, -0.475], radius + 0.011, chrome)
    dash.rod([x, y, -0.477], [x, y, -0.471], radius, graphite, 'rubber')
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.61
      const tick = (scale: number): Point =>
        [x + Math.sin(a) * radius * scale, y + Math.cos(a) * radius * scale, -0.469]
      dash.rod(tick(0.68), tick(0.92), 0.0024, ivory, 'enamel')
    }
    const a = MathUtils.degToRad(angle)
    dash.rod([x, y, -0.466], [x + Math.sin(a) * radius * 0.74, y + Math.cos(a) * radius * 0.74, -0.466],
      0.0037, orange, 'enamel')
  }

  dash.rod([0.337, 0.568, -0.61], [0.337, 0.676, -0.236], 0.045, graphite, 'rubber')
  const helm = new Parts(shop)
  helm.ring([0, 0, 0], 0.176, 0.019, 0x8e4725, 'timber')
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3
    helm.rod([0, 0, 0], [0.176 * Math.sin(a), -0.176 * Math.cos(a), 0], 0.012)
  }
  helm.rod([0, 0, -0.035], [0, 0, 0.025], 0.043, chrome)
  helm.rod([0, 0, 0.025], [0, 0, 0.031], 0.028, brass)
  const wheel = helm.build('Steering wheel', [0.337, 0.676, -0.236])
  wheel.rotation.x = -0.39
  dash.block([0.684, 0.51, -0.195], [0.121, 0.245, 0.314], 0.041, graphite, 'rubber')
  dash.rod([0.673, 0.617, -0.19], [0.632, 0.782, -0.26], 0.014)
  dash.oval([0.632, 0.782, -0.26], [0.042, 0.038, 0.044], 0xa04124, 'enamel')

  // Swept wraparound windscreen, split at the centre mullion.
  const sill: Point[] = [
    [-0.815, 0.625, -0.092], [-0.761, 0.82, -0.672], [-0.601, 0.826, -0.838],
    [0, 0.826, -0.9], [0.601, 0.826, -0.838], [0.761, 0.82, -0.672], [0.815, 0.625, -0.092],
  ]
  const rim = sill.map(([x, , z], i): Point => i === 0 || i === 6
    ? [x, 0.712, z + 0.014] : [x * 0.943, 1.163 - 0.09 * x * x, z + 0.223])
  dash.strip(sill, rim, 0x357b8c, 'glass')
  for (let i = 0; i < rim.length; i++) {
    if (i !== 1 && i !== 5) dash.rod(sill[i], rim[i], 0.015)
    if (!i) continue
    dash.rod(sill[i - 1], sill[i], 0.018, graphite, 'rubber')
    dash.rod(rim[i - 1], rim[i], 0.021)
  }
  const console = dash.build('Console')
  console.add(wheel)
  return { console, wheel }
}
