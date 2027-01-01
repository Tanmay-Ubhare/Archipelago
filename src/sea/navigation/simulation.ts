import type { Docking } from './docking'

export type Pose = { x: number; z: number; yaw: number }
export type Controls = { throttle: number; steer: number; brake: boolean; boost: boolean }
export type Resolve = (start: Pose, end: Pose) => number | void
type AfterStep = (pose: Pose, speed: number, yawRate: number, time: number, dt: number, boostLift: number) => void
export const tick = 1 / 60

// Metres, seconds and m/s². Response times are for a full lever sweep.
export const propulsion = {
  cruiseSpeed: 14, boostSpeed: 22, reverseSpeed: 4,
  acceleration: 9, boostAcceleration: 12, reverseAcceleration: 3.5,
  coastDeceleration: 2.8, brakeDeceleration: 18,
  throttleSeconds: 0.18, boostSeconds: 0.26,
  dragAtCruise: 0.65, shiftDeceleration: 4.5,
} as const

// Degrees per second, metres per second, response times in seconds and bank in degrees.
export const steering = {
  idleYaw: 26, cruiseYaw: 62, boostYaw: 44, fullAuthoritySpeed: 5,
  turnSeconds: 0.115, releaseSeconds: 0.14, maxBank: 6,
  wheelRadians: 1.35, motorRadians: 0.48,
} as const

function yawLimit(speed: number) {
  const low = Math.min(1, speed / steering.fullAuthoritySpeed)
  const high = Math.min(1, Math.max(0, speed - propulsion.cruiseSpeed) /
    (propulsion.boostSpeed - propulsion.cruiseSpeed))
  const degrees = steering.idleYaw + (steering.cruiseYaw - steering.idleYaw) * low * (2 - low)
    - (steering.cruiseYaw - steering.boostYaw) * high * high * (3 - 2 * high)
  return degrees * Math.PI / 180
}

export type Drive = { speed: number; power: number; boost: number }

function approach(value: number, goal: number, delta: number) {
  return value + Math.max(-delta, Math.min(delta, goal - value))
}

export function angleDelta(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

// Metres, seconds, clockwise radians from north. No rendering state lives here.
export class Voyage {
  pose: Pose
  previous: Pose
  private readonly home: Pose

  constructor(spawn: Pose = { x: 0, z: 0, yaw: 0 }) {
    this.home = { ...spawn }
    this.pose = { ...spawn }
    this.previous = { ...spawn }
  }
  speed = 0
  power = 0
  boost = 0
  private previousDrive: Drive = { speed: 0, power: 0, boost: 0 }
  private display: Drive = { speed: 0, power: 0, boost: 0 }
  yawRate = 0
  impact = 0
  private slideX = 0
  private slideZ = 0
  private helm = 0
  private previousHelm = 0
  time = 0
  private remainder = 0

  reset(spawn = this.home) {
    this.pose = { ...spawn }
    this.impact = 0
    this.slideX = this.slideZ = 0
    this.speed = this.yawRate = this.power = this.boost = 0
    this.helm = this.previousHelm = 0
    this.pause()
  }

  pause() {
    this.remainder = 0
    this.previous = this.pose
    this.power = this.boost = 0
  }

  private propel({ throttle, boost, brake }: Controls) {
    const p = propulsion
    const opposing = this.speed * throttle < 0
    const demand = brake || opposing ? 0 : throttle
    const boosting = demand > 0 && boost
    this.power = approach(this.power, demand, tick / p.throttleSeconds)
    this.boost = approach(this.boost, boosting ? 1 : 0, tick / p.boostSeconds)

    // Quadratic resistance gives a shorter glide at high speed and a finite stop.
    const drag = p.coastDeceleration * (1 + p.dragAtCruise * (this.speed / p.cruiseSpeed) ** 2)
    if (!demand) {
      const coast = drag * (1 - 0.6 * Math.abs(this.power))
      const shift = Math.min(p.brakeDeceleration, drag + p.shiftDeceleration)
      this.speed = approach(this.speed, 0, tick * (brake ? p.brakeDeceleration : opposing ? shift : coast))
      if (!this.speed) this.power = this.boost = 0
      return
    }
    // Keep small joystick movements precise around a berth at the faster cruise limit.
    const target = demand * Math.abs(demand) *
      (demand < 0 ? p.reverseSpeed : boosting ? p.boostSpeed : p.cruiseSpeed)
    const thrust = demand < 0 ? p.reverseAcceleration
      : p.acceleration + (p.boostAcceleration - p.acceleration) * this.boost
    // Ease into each limit, including the glide back to cruise on Shift release.
    const rate = Math.abs(this.speed) > Math.abs(target) ? drag : thrust * Math.max(0, this.power * Math.sign(demand))
    const ease = Math.min(1, 0.2 + Math.abs(target - this.speed))
    this.speed = approach(this.speed, target, rate * ease * tick)
  }

  private step(input: Controls, resolve: Resolve, docking?: Docking) {
    this.previousDrive.speed = this.speed
    this.previousDrive.power = this.power
    this.previousDrive.boost = this.boost
    if (docking && docking.mode !== 'exploring') {
      this.previous = this.pose
      this.pose = docking.step(this.previous, tick, resolve)
      this.previousHelm = this.helm
      this.helm = this.slideX = this.slideZ = this.impact = 0
      this.power = approach(this.power, 0, tick / propulsion.throttleSeconds)
      this.boost = approach(this.boost, 0, tick / propulsion.boostSeconds)
      const dx = this.pose.x - this.previous.x, dz = this.pose.z - this.previous.z
      const moving = docking.mode === 'docking'
      this.speed = moving ? (dx * Math.sin(this.pose.yaw) - dz * Math.cos(this.pose.yaw)) / tick : 0
      this.yawRate = moving ? angleDelta(this.previous.yaw, this.pose.yaw) / tick : 0
      this.time += tick
      return
    }
    this.propel(input)

    // The helm turns the bow in the requested direction even in reverse.
    // Filter before applying the speed limit so a boost never exceeds its cap.
    const velocity = Math.abs(this.speed)
    this.previousHelm = this.helm
    const response = input.steer ? steering.turnSeconds : steering.releaseSeconds
    this.helm += (input.steer - this.helm) * (1 - Math.exp(-tick / response))
    if (!input.steer && Math.abs(this.helm) < 0.001) this.helm = 0
    this.yawRate = this.helm * yawLimit(velocity)
    const yaw = this.pose.yaw + this.yawRate * tick
    // Carry the projected tangent instead of losing the same normal component
    // every tick. The helm takes over again within a fraction of a second.
    const forwardX = Math.sin(yaw), forwardZ = -Math.cos(yaw)
    const carry = velocity > .2 ? Math.exp(-tick / .16) : 0
    const courseX = forwardX + this.slideX * carry, courseZ = forwardZ + this.slideZ * carry
    const travel = this.speed * tick / Math.max(1, Math.hypot(courseX, courseZ))
    const dx = courseX * travel, dz = courseZ * travel
    const next = { x: this.pose.x + dx, z: this.pose.z + dz, yaw }
    const shore = resolve(this.pose, next) || 0
    // Discard speed that could not be spent moving along the resolved path.
    const travelled = Math.hypot(next.x - this.pose.x, next.z - this.pose.z)
    const retained = Math.min(velocity, travelled / tick)
    const sign = Math.sign(this.speed)
    if (retained > .2 && (Math.abs(next.x - this.pose.x - dx) > 1e-7 || Math.abs(next.z - this.pose.z - dz) > 1e-7)) {
      this.slideX = (next.x - this.pose.x) * sign / travelled - forwardX
      this.slideZ = (next.z - this.pose.z) * sign / travelled - forwardZ
    } else {
      this.slideX *= carry
      this.slideZ *= carry
    }
    this.impact = Math.sign(this.speed) * Math.max(0, velocity - retained - .6)
    this.speed = Math.sign(this.speed) * retained * (1 - shore * shore * 1.8 * tick)
    this.previous = this.pose
    this.pose = next
    this.time += tick
  }

  get alpha() {
    return this.previous === this.pose ? 1 : Math.max(0, this.remainder / tick)
  }

  get renderTime() {
    return this.time - (1 - this.alpha) * tick
  }

  get renderSteer() {
    return this.previousHelm + (this.helm - this.previousHelm) * this.alpha
  }

  get renderDrive(): Drive {
    const a = this.previousDrive, t = this.alpha
    this.display.speed = a.speed + (this.speed - a.speed) * t
    this.display.power = a.power + (this.power - a.power) * t
    this.display.boost = a.boost + (this.boost - a.boost) * t
    return this.display
  }

  advance(seconds: number, input: Controls, resolve: Resolve, afterStep?: AfterStep, docking?: Docking): Pose {
    this.remainder += Math.max(0, Math.min(seconds, 0.1))
    for (let i = 0; i < 6 && this.remainder + 1e-10 >= tick; i++) {
      this.step(input, resolve, docking)
      const boostLift = this.boost * Math.max(0, this.speed) / propulsion.boostSpeed
      afterStep?.(this.pose, this.speed, this.yawRate, this.time, tick, boostLift)
      this.remainder -= tick
    }
    const t = this.alpha
    return {
      x: this.previous.x + (this.pose.x - this.previous.x) * t,
      z: this.previous.z + (this.pose.z - this.previous.z) * t,
      yaw: this.previous.yaw + angleDelta(this.previous.yaw, this.pose.yaw) * t,
    }
  }
}
