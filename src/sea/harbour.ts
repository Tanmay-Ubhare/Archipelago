import { type Group, type Scene } from 'three'
import { Boundaries } from './collisions'
import { channel, destinations } from './world'
import { Geometry } from './geometry'
import { addIslands, coasts } from './islands'
import { createWater } from './water'
import { addHomeJetty } from './homeJetty'
import { addHomeVillage } from './homeVillage'
import { projectPort } from './projectPort'
import { addHomeLife, fishingSkiff } from './homeLife'

const paper = 0xfff2cf

export function addHarbour(scene: Scene) {
  const bounds = new Boundaries()
  const near = new Geometry(bounds)
  const far = new Geometry(bounds)
  const palms = addIslands(near, far, bounds)
  const jetty = new Geometry()
  addHomeJetty(jetty)
  const port = projectPort()
  const tender = fishingSkiff(bounds,-11.5,-66,1.7)
  for (const dock of destinations) {
    if (dock.enabled) for (const rect of dock.boundaries.piers) bounds.rectangle(...rect)
  }
  const buoys: Group[] = []
  const mooring = new Geometry()
  mooring.post([0,-.22,0],[0,.22,0],.39,0xd8552b)
  mooring.post([0,.22,0],[0,.32,0],.33,paper)
  mooring.ring([0,.37,0],[.12,.12,.32],0x263941)
  const float = mooring.build('Mooring float',true)
  float.position.set(12,0,-70)
  bounds.circle(12,-70,.39)
  buoys.push(float)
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
      bounds.circle(x, z, channel.buoyRadius)
    }
  }
  const water = createWater(coasts)
  const shore = near.build('Home shore', true)
  const village = addHomeVillage(shore)
  const life = addHomeLife(village.ground, bounds)
  const obstacles = [
    shore,
    jetty.build('Fishing jetty', true, .72),
    far.build('Distant coast', false),
    port.quay,
    ...village.buildings,
    ...life.obstacles,
  ]
  scene.add(water.mesh, ...obstacles, ...palms, ...buoys, ...life.objects, ...port.details, tender.boat, tender.lines)
  return {
    bounds, obstacles: [...obstacles, ...palms], sample: water.sample, heightAt: water.heightAt,
    update(time: number, launch: Group, reduced = false, visual?: Group) {
      water.update(time, launch, reduced, visual)
      port.update(reduced ? 0 : time)
      tender.update(water.heightAt, reduced)
      life.update(time, water.heightAt, reduced)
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
