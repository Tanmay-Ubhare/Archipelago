import type { Attitude } from '../waves'
import { propulsion, steering, type Drive, type Pose } from '../simulation'
import { createConsole, createInterior } from './cockpit'
import { createEngine } from './engine'
import { createFittings } from './fittings'
import { createDeck, createHull } from './hull'
import { group, Workshop } from './parts'

export function createLaunch() {
  const shop = new Workshop()
  const root = group('Home launch')
  const visual = group('Rocking assembly')
  const helm = createConsole(shop)
  const engine = createEngine(shop)
  const gear = createFittings(shop)
  visual.add(createHull(shop), createDeck(shop), createInterior(shop),
    helm.console, engine.mount, gear.accessories)

  // Follow the transom in XZ. The wake samples the water surface for Y.
  const stern = [group('Port wake', [-0.62, 0, 2.52]), group('Starboard wake', [0.62, 0, 2.52])] as const
  visual.add(...stern)
  root.add(visual)

  function update(pose: Pose, steer: number, drive: Drive, attitude: Attitude,
      time: number, dt: number, reduced: boolean) {
    root.position.set(pose.x, 0, pose.z)
    root.rotation.y = -pose.yaw
    const { speed, power, boost } = drive
    const flow = reduced ? 0 : Math.abs(speed) / propulsion.boostSpeed
    const t = reduced ? 0 : time
    visual.position.y = reduced ? 0 : attitude.heave
    visual.rotation.set(reduced ? 0 : attitude.pitch, 0, reduced ? 0 : attitude.roll)

    helm.wheel.rotation.z = -steer * steering.wheelRadians
    const reverse = Math.min(1, Math.max(0, -speed / 0.6))
    engine.pivot.rotation.y = steer * steering.motorRadians * (1 - 2 * reverse)
    engine.housing.position.y = Math.sin(52 * t) * (0.001 + 0.004 * Math.abs(power) + 0.002 * boost)
    if (!reduced) engine.propeller.rotation.z += dt * (speed * 3 + power * (9 + 5 * boost))
    gear.front.rotation.x = 0.075 * Math.sin(t * 2.6) - flow * 0.19
    gear.aft.rotation.x = 0.09 * Math.sin(t * 2.2) - flow * 0.23
    gear.flutter(t, flow)
  }
  return { root, visual, stern, propeller: engine.propeller, update }
}
