import type { Pose, Resolve } from './simulation'
import type { Destination } from '../world/world'

export type Mode = 'exploring' | 'docking' | 'reading' | 'undocking'
const smooth = (t: number) => t * t * (3 - 2 * t)
type Point = Pick<Pose, 'x' | 'z'>

// Only explicit requests acquire the helm. The same fixed clock drives travel,
// buoyancy, reading at rest and the short handoff back to manual control.
export class Docking {
  mode: Mode = 'exploring'
  destination?: Destination
  blocked = false
  private elapsed = 0
  private start!: Pose
  private speed = 0
  private turn = 0
  private duration = 0
  private join = 0
  private approach!: Point
  private candidate = { x: 0, z: 0, yaw: 0 }

  begin(dock: Destination | undefined, pose: Pose, speed: number) {
    if (this.mode !== 'exploring' || !dock?.enabled ||
        Math.hypot(pose.x - dock.dock.x, pose.z - dock.dock.z) >= dock.exitRadius) return false
    this.destination = dock
    this.mode = 'docking'
    this.blocked = false
    this.elapsed = 0
    this.start = { ...pose }
    this.speed = speed
    const { dock: end, approach, direction } = dock
    const delta = end.yaw - pose.yaw
    this.turn = Math.atan2(Math.sin(delta), Math.cos(delta))

    // Join the approach line at the registered point from offshore. Inside the
    // final leg, join ahead of the bow instead of backing out past the trigger.
    const dx = end.x - pose.x, dz = end.z - pose.z
    const remaining = dx * direction.x + dz * direction.z
    const length = Math.hypot(end.x - approach.x, end.z - approach.z)
    const ahead = Math.min(length, Math.max(0, remaining))
    const cross = Math.abs(dx * direction.z - dz * direction.x)
    this.join = remaining > length + .5 || (cross > 1.5 && ahead > 2) ? ahead : 0
    this.approach = { x: end.x - this.join * direction.x, z: end.z - this.join * direction.z }
    const travel = this.join + Math.hypot(this.approach.x - pose.x, this.approach.z - pose.z)
    this.duration = Math.max(.52, Math.abs(this.turn) * .55, .38 + travel / 5.8)
    return true
  }

  leave() {
    if (this.mode !== 'reading' && this.mode !== 'docking') return
    this.mode = 'undocking'
    this.elapsed = 0
  }

  // Cubic Hermite easing retains incoming momentum and stops at the berth.
  // Check every small translation and rotation before committing it.
  step(pose: Pose, dt: number, resolve: Resolve): Pose {
    this.elapsed += dt
    if (this.mode === 'undocking' && this.elapsed >= .38) {
      this.mode = 'exploring'
      this.destination = undefined
    }
    if (this.mode !== 'docking') return pose
    const end = this.destination!.dock
    const t = Math.min(1, this.elapsed / this.duration)
    const split = this.join ? Math.max(.3, 1 - this.join / (this.duration * 5.8)) : 1
    const finalLeg = t > split
    const a = finalLeg ? this.approach : this.start
    const b = finalLeg ? end : this.approach
    const u = finalLeg ? (t - split) / (1 - split) : t / split
    const ease = smooth(u)
    const coast = finalLeg ? 0 : this.speed * this.elapsed * (1 - u) ** 2 / (1 + this.elapsed * 1.4)
    const x = a.x + (b.x - a.x) * ease + Math.sin(this.start.yaw) * coast
    const z = a.z + (b.z - a.z) * ease - Math.cos(this.start.yaw) * coast
    const yaw = this.start.yaw + this.turn * smooth(t)
    const next = this.candidate
    next.x = x
    next.z = z
    next.yaw = yaw
    resolve(pose, next)
    if (Math.hypot(next.x - x, next.z - z) > 1e-6 || Math.abs(next.yaw - yaw) > 1e-6) {
      this.blocked = true
      this.leave()
      return pose
    }
    if (t === 1) this.mode = 'reading'
    return { x, z, yaw }
  }
}
