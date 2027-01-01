import { MathUtils, Vector4 } from 'three'
import type { Pose } from '../navigation/simulation'

// Direction X/Z, amplitude (m), wavelength (m), period (s), phase offset (rad).
const waves = [
  [1, -0.35, 0.13, 11, 4.4, 0],
  [-0.4, -1, 0.07, 6.5, 3.1, 1.2],
  [0.6, 1, 0.035, 3.2, 1.9, 2.4],
]

// Pack spatial frequency, angular frequency and amplitude once for both samplers.
export const components = waves.map(([x, z, amplitude, length, period]) => {
  const k = 2 * Math.PI / (length * Math.hypot(x, z))
  return new Vector4(x * k, z * k, 2 * Math.PI / period, amplitude)
})
export const offsets = new Float32Array(waves.map(wave => wave[5]))

export function waveHeight(x: number, z: number, time: number) {
  let height = 0
  for (let i = 0; i < components.length; i++) {
    const w = components[i]
    height += w.w * Math.sin(x * w.x + z * w.y - time * w.z + offsets[i])
  }
  return height
}

export const waveGLSL = /* glsl */ `
uniform vec4 components[${components.length}];
uniform float offsets[${components.length}];
uniform float seconds;
vec3 waveSample(vec2 p) {
  vec3 wave = vec3(0.);
  for (int i = 0; i < ${components.length}; i++) {
    vec4 w = components[i];
    float phase = dot(p,w.xy) - seconds * w.z + offsets[i];
    wave += w.w * vec3(sin(phase), w.xy * cos(phase));
  }
  return wave;
}
`

export type Attitude = { heave: number; pitch: number; roll: number }
const level = (): Attitude => ({ heave: 0, pitch: 0, roll: 0 })
const pitchLimit = Math.PI / 30
const heaveLimit = .22

// A stationary launch uses the same four supports as a powered one.
export class Buoyancy {
  private sample: typeof waveHeight
  private previous = level()
  private current = level()
  private display = level()
  private speed = 0
  private rollLimit: number

  constructor(sample = waveHeight, maxBank = 6) {
    this.sample = sample
    this.rollLimit = MathUtils.degToRad(maxBank)
  }

  step(pose: Pose, speed: number, yawRate: number, time: number, dt: number, boostLift = 0, impact = 0) {
    const { x, z, yaw } = pose
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const bow = this.sample(x + 1.7 * s, z - 1.7 * c, time)
    const stern = this.sample(x - 1.7 * s, z + 1.7 * c, time)
    const port = this.sample(x - 0.72 * c, z - 0.72 * s, time)
    const starboard = this.sample(x + 0.72 * c, z + 0.72 * s, time)
    const heave = MathUtils.clamp((bow + stern + port + starboard) * .25, -heaveLimit, heaveLimit)
    const velocity = Math.abs(speed)
    const acceleration = dt ? MathUtils.clamp((speed - this.speed) / dt, -9, 6) : 0
    const trim = acceleration * 0.0035 * Math.min(1, velocity / 3) + 0.014 * boostLift
    const bank = yawRate * velocity * 0.006
    // Local bow is -Z, starboard is +X. Positive X and Z rotations lift them.
    const pitch = MathUtils.clamp(Math.atan2(bow - stern, 3.4) + trim, -pitchLimit, pitchLimit)
    const roll = MathUtils.clamp(Math.atan2(starboard - port, 1.44) - bank, -this.rollLimit, this.rollLimit)
    // Shorten the lag while crossing crests quickly. dt=0 snaps on spawn/reset.
    const k = dt ? 1 - Math.exp(-dt * (1 + velocity * 0.12) / 0.09) : 1
    this.speed = speed
    Object.assign(this.previous, this.current)
    this.current.heave += k * (heave - this.current.heave)
    this.current.pitch += k * (pitch - this.current.pitch)
    // A small nod toward the struck end decays with the existing buoyancy damping.
    if (impact && dt) this.current.pitch = MathUtils.clamp(this.current.pitch - .002 * impact, -pitchLimit, pitchLimit)
    this.current.roll += k * (roll - this.current.roll)
    if (!dt) Object.assign(this.previous, this.current)
  }

  interpolate(alpha: number) {
    const a = this.previous, b = this.current
    this.display.heave = MathUtils.lerp(a.heave, b.heave, alpha)
    this.display.pitch = MathUtils.lerp(a.pitch, b.pitch, alpha)
    this.display.roll = MathUtils.lerp(a.roll, b.roll, alpha)
    return this.display
  }
}
