import { type Group, type Scene } from 'three'
import { Boundaries } from './collisions'
import { channel } from './camera'
import { Geometry, type Point } from './geometry'
import { addIslands, coasts } from './islands'
import { createWater } from './water'

const timber = 0x70422c
const paper = 0xfff2cf

function home(pier: Geometry, bounds: Boundaries) {
  const { edge, length } = channel.jetty
  const wood = [0x97613e, 0xad7045, 0x986041, 0xa2683f, 0x805338]
  const width = 2.65
  const middle = edge - width / 2
  bounds.rectangle(edge - width, -length / 2, edge, length / 2)
  bounds.rectangle(-12.6, -1.43, edge - width, 1.43)
  for (let i = 0; i < 40; i++) {
    pier.box([middle, 0.89, -length / 2 + (i + 0.5) * 0.3], [width, 0.16, 0.286], wood[i % 5])
  }
  for (const x of [edge - 0.19, edge - width + 0.19]) {
    pier.box([x, 0.68, 0], [0.24, 0.34, length], timber)
    for (let i = 0; i <= 6; i++) {
      const z = (i - 3) * 1.93
      if (i === 3 && x < middle) continue
      pier.post([x, -0.65, z], [x, 1.46, z], 0.166, timber)
      pier.post([x, 1.46, z], [x, 1.52, z], 0.17, 0xd6a675)
      pier.post([x, 1.18, z], [x, 1.32, z], 0.182, 0xc99d63)
      if (i === 5 || i === 6 || i === 1 || i === 2) {
        const low: Point = [x, 1.03, z - 0.965]
        pier.post([x, 1.26, z - 1.93], low, 0.029, 0xc99d63)
        pier.post(low, [x, 1.26, z], 0.029, 0xc99d63)
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    pier.box([edge - width - 0.15 - i * 0.3, 0.87, 0], [0.288, 0.19, 2.6], wood[(i * 2) % 5])
  }
  for (let i = 0; i < 7; i++) {
    const top = 1.12 + i * 0.19
    pier.box([-8.36 - 0.41 * i, top - 1.2, 0], [0.42, 2.4, 2.8], 0x99523b)
    pier.box([-8.36 - 0.41 * i, top, 0], [0.45, 0.09, 2.86], 0xc7805b)
  }
  pier.box([-11.82, 1.3, -1.6], [1.6, 2.03, 6.12], 0x914f3d)
  for (let i = 0; i < 12; i++) {
    pier.box([-11.82, 2.36, 1.18 - i * 0.51], [1.64, 0.14, 0.495], 0xc7805b)
  }

  // Raised laterite foundation and overhanging tiled gable.
  const x = -15.45
  const z = -2.9
  pier.box([x, 1.5, z], [6.6, 1.95, 8.8], 0x824632)
  pier.box([x, 3.99, z], [5.8, 3.1, 7], 0xffdca0)
  pier.box([x + 2.93, 3.68, z], [0.12, 2.45, 2.9], 0x244d4d)
  pier.box([x + 3.24, 5.2, z], [1.14, 0.14, 3.68], 0xb95b40, [0, 0, -0.18])
  pier.box([x + 3, 3.68, z], [0.12, 2.45, 0.08], timber)
  for (const side of [-1, 1]) {
    pier.box([x, 4.08, z + 3.52 * side], [2.9, 1.42, 0.1], 0x315052)
    pier.box([x, 4.08, z + 3.58 * side], [0.15, 1.46, 0.1], timber)
    for (const dz of [-3.53, -1.55, 1.55, 3.53]) {
      pier.box([x + 2.94 * side, 3.99, z + dz], [0.22, 3.22, 0.22], timber)
    }
    const end = x + side * 2.9
    pier.face(0xffdaad, [end, 5.54, z - 3.5], [end, 5.54, z + 3.5], [end, 7.22, z])
    const rotation: Point = [0.44 * side, 0, 0]
    pier.box([x, 6.3, z + 2.1 * side], [7.3, 0.25, 4.68], 0xb95b40, rotation)
    for (let i = -9; i <= 9; i++) {
      pier.box([x + i * 0.39, 6.43, z + 2.1 * side], [0.085, 0.11, 4.72], 0xcc6d48, rotation)
    }
  }
  pier.post([x - 3.73, 7.38, z], [x + 3.73, 7.38, z], 0.19, 0xd16b42)
}

function projects(pier: Geometry, bounds: Boundaries) {
  const { x, z } = channel.crane
  const yellow = 0xffbd25
  const steel = 0x324752
  pier.box([-2, 0.38, -75], [22, 1.9, 13], 0x927463)
  pier.box([-2, 1.34, -75], [22.3, 0.25, 13.3], 0xe1ba86)
  pier.box([x, 0.36, z - 1], [channel.crane.baseWidth, 1.92, 10], 0x695b50)
  bounds.rectangle(-13.15, -81.65, 9.15, -68.35)
  bounds.rectangle(x - channel.crane.baseWidth / 2, z - 6, x + channel.crane.baseWidth / 2, z + 4)
  for (let i = 0; i < 3; i++) {
    pier.box([2.8 + 2.36 * i, 2.6, -74 + i], [2.26, 2.35, 5.9], [0xb55434, 0x397179, 0x9d422a][i])
  }
  for (const dx of [-1.35, 1.35]) {
    for (const dz of [-1.4, 1.4]) {
      pier.post([x + dx, 1.3, z + dz], [x + dx * 0.5, 7.7, z + dz * 0.5], 0.32, yellow)
    }
    pier.post([x + dx, 2.2, z + 1.3], [x - dx * 0.6, 6.3, z + 0.75], 0.13, 0xbe7626)
  }
  pier.box([x, 7.62, z], [3.35, 0.55, 3.05], steel)
  pier.box([x - 0.8, 8.55, z], [2.5, 1.48, 2.4], yellow)
  pier.box([x + 0.92, 8.72, z + 0.66], [1.17, 1.16, 1.36], steel)
  pier.box([x - 4.6, 9.55, z], [1.85, 1.5, 2.55], 0x946638)
  for (const dz of [-0.61, 0.61]) {
    for (const y of [9.6, 10.85]) {
      pier.box([x + 3.7, y, z + dz], [17.8, 0.34, 0.35], yellow)
    }
    for (let i = 0; i < 14; i++) {
      const rise = i % 2 === 0 ? 1.25 : 0
      pier.post([x - 5.2 + i * 1.27, 9.6 + rise, z + dz],
        [x - 5.2 + (i + 1) * 1.27, 10.85 - rise, z + dz], 0.109, yellow)
    }
  }
  pier.box([x + 9, 9.35, z], [1.7, 0.58, 1.72], steel)
  for (const dx of [8.7, 9.3]) pier.post([x + dx, 9.25, z], [x + dx, 5.5, z], 0.065, steel)
  pier.box([x + 9, 5.2, z], [0.97, 0.81, 0.81], yellow)
}

export function addHarbour(scene: Scene) {
  const bounds = new Boundaries()
  const near = new Geometry(bounds)
  const far = new Geometry(bounds)
  const palms = addIslands(near, far, bounds)
  home(near, bounds)
  projects(far, bounds)
  const buoys: Group[] = []
  for (const z of channel.gates) {
    for (const x of [-channel.halfWidth, channel.halfWidth]) {
      const color = x < 0 ? 0xdf482d : 0x128361
      const marker = new Geometry()
      marker.post([0, -0.2, 0], [0, 0.39, 0], 0.61, color)
      marker.post([0, 0.39, 0], [0, 1.61, 0], 0.21, paper)
      marker.post([0, 0.7, 0], [0, 1.08, 0], 0.225, color)
      marker.post([0, 1.53, 0], [0, 1.85, 0], 0.29, color)
      const buoy = marker.build('Channel buoy', z === channel.gates[0])
      buoy.position.set(x, 0, z)
      buoys.push(buoy)
      bounds.circle(x, z, 0.61)
    }
  }
  const water = createWater(coasts)
  const obstacles = [near.build('Home shore', true), far.build('Coast and projects', false)]
  scene.add(water.mesh, ...obstacles, ...palms, ...buoys)
  return {
    bounds, obstacles: [...obstacles, ...palms], sample: water.sample, heightAt: water.heightAt,
    update(time: number, launch: Group, reduced = false, visual?: Group) {
      water.update(time, launch, reduced, visual)
      buoys.forEach(buoy => {
        const { x, z } = buoy.position
        const height = water.heightAt
        buoy.position.y = height(x, z)
        buoy.rotation.x = 0.55 * Math.atan(height(x, z - .5) - height(x, z + .5))
        buoy.rotation.z = 0.55 * Math.atan(height(x + .5, z) - height(x - .5, z))
      })
      palms.forEach((palm, i) => {
        palm.rotation.z = 0.019 * Math.sin(time * 1.12 + i * 0.73)
        palm.rotation.x = 0.009 * Math.sin(time * 1.65 + i)
      })
    },
  }
}
