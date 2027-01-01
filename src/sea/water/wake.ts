import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, MathUtils, Mesh, InstancedMesh, Matrix4, PlaneGeometry,
  ShaderMaterial, Vector3, type DataTexture, type Object3D, type Vector4,
} from 'three'
import type { Drive } from '../navigation/simulation'

const capacity = 160
export const wakeLifetime = 2.5
const columns = 5, washRows = 17
const vertices = (3 * (capacity + 1) + washRows) * columns
type Height = (x: number, z: number) => number
type Shoreline = { texture: DataTexture; region: Vector4; distance: (x: number, z: number) => number }
const flat = () => 0

// Centre and half-beam encode both anchor positions and their original outward axes.
class Sample {
  x = 0
  z = 0
  dx = 0
  dz = 0
  born = 0
  speed = 0
  start = false

  between(a: Sample, b: Sample, t: number) {
    this.x = MathUtils.lerp(a.x, b.x, t)
    this.z = MathUtils.lerp(a.z, b.z, t)
    this.dx = MathUtils.lerp(a.dx, b.dx, t)
    this.dz = MathUtils.lerp(a.dz, b.dz, t)
    this.speed = MathUtils.lerp(a.speed, b.speed, t)
    this.born = MathUtils.lerp(a.born, b.born, t)
    this.start = false
  }
}

const foam = /* glsl */ `
uniform float seconds;
#ifdef USE_SHORE
uniform sampler2D shore;
uniform vec4 region;
#endif
varying vec2 world;
varying vec4 band;
float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  #ifdef USE_SHORE
    float coast = texture2D(shore, (world - region.xy) / region.zw).r;
    if (coast <= 0.) discard;
  #endif
  float age = band.z, jet = band.w;
  // A bright propeller trail breaks into round beads. The two fainter
  // side runs spread with the hull and fade before the central trail.
  float centre = step(1.5,jet);
  float wash = step(.5,jet) - centre;
  float seed = seconds - age * ${wakeLifetime};
  float phase = seed * mix(14.,18.,centre);
  float cell = floor(phase);
  float jitter = hash(vec2(cell,jet));
  vec2 bubble = vec2(band.x + (jitter - .5) * .28, (fract(phase) - .5) * 1.65);
  float radius = (.58 + .34 * jitter) * (1. - smoothstep(.08,.58,age));
  float disc = 1. - smoothstep(radius - .065, radius + .065, length(bubble));
  float spine = 1. - smoothstep(.37,.65,abs(bubble.x) + age * 1.9);
  float froth = max(disc, spine * centre);
  float alpha = band.y * mix(froth * mix(.12,1.,centre),spine, wash);
  #ifdef USE_SHORE
    alpha *= smoothstep(0., .38, coast);
  #endif
  gl_FragColor = vec4(mix(vec3(.76,.98,.97),vec3(1.,1.,1.),froth),alpha);
  #include <colorspace_fragment>
}
`

// Three strips and the short propeller plume share a single indexed draw.
export class Wake {
  private positions = new BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(DynamicDrawUsage)
  private bands = new BufferAttribute(new Float32Array(vertices * 4), 4).setUsage(DynamicDrawUsage)
  private indices = new BufferAttribute(new Uint16Array(vertices * 6), 1).setUsage(DynamicDrawUsage)
  private geometry = new BufferGeometry()
  readonly mesh = new Mesh(this.geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6,
    uniforms: { seconds: { value: 0 }, bias: { value: .012 } },
    vertexShader: `
      attribute vec4 ribbon;
      uniform float bias;
      varying vec4 band;
      varying vec2 world;
      void main() {
        world = position.xz;
        band = ribbon;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        // Tolerate grid interpolation error in depth only, without lifting the foam.
        gl_Position.z += projectionMatrix[3][2] * bias / gl_Position.w;
      }
    `,
    fragmentShader: foam,
  }))
  private history = Array.from({ length: capacity }, () => new Sample())
  private first = 0
  private count = 0
  private writing = false
  private current = new Sample()
  private port = new Vector3()
  private starboard = new Vector3()
  private lastTime = -1
  private vertex = 0
  private index = 0
  private maxSpeed: number
  private readonly spacing: number
  private height: Height = flat

  readonly spray: WaterSpray
  private wash = 0
  private jet = new Vector3()
  private jetDirection = new Vector3()

  constructor(maxSpeed: number, low = false, shoreline?: Shoreline) {
    this.spray = new WaterSpray(low, shoreline?.distance)
    if (shoreline) {
      const material = this.mesh.material
      material.defines.USE_SHORE = 1
      material.uniforms.shore = { value: shoreline.texture }
      material.uniforms.region = { value: shoreline.region }
    }
    if (low) this.mesh.material.uniforms.bias.value = .052
    this.maxSpeed = maxSpeed
    // Retain a full fade even at maximum boost without growing the buffers.
    this.spacing = Math.max(.24, maxSpeed * wakeLifetime / (capacity - 2))
    this.geometry.setAttribute('position', this.positions)
    this.geometry.setAttribute('ribbon', this.bands)
    this.geometry.setIndex(this.indices)
    this.mesh.name = 'Stern foam'
    this.mesh.frustumCulled = false
    this.reset()
  }

  reset() {
    this.spray.reset()
    this.wash = 0
    this.count = this.first = 0
    this.writing = false
    this.lastTime = -1
    this.geometry.setDrawRange(0, 0)
    this.mesh.visible = false
  }

  private at(i: number) {
    return this.history[(this.first + i) % capacity]
  }

  private append() {
    if (this.count === capacity) {
      this.first = (this.first + 1) % capacity
      this.count--
    }
    return this.at(this.count++)
  }

  private record(time: number) {
    while (this.count && time - this.at(0).born >= wakeLifetime) {
      this.first = (this.first + 1) % capacity
      this.count--
    }
    const now = this.current
    if (Math.abs(now.speed) <= .7) {
      this.writing = false
      return
    }
    let prev = this.at(Math.max(0, this.count - 1))
    if (!this.writing || !this.count || prev.speed * now.speed < 0) {
      const start = this.append()
      start.between(now, now, 1)
      start.start = true
      this.writing = true
      return
    }
    // Resample long render frames. The live endpoint fills the fractional last segment.
    let distance = Math.hypot(now.x - prev.x, now.z - prev.z)
    while (distance >= this.spacing) {
      const next = this.append()
      next.between(prev, now, this.spacing / distance)
      prev = next
      distance -= this.spacing
    }
  }

  private row(x: number, z: number, dx: number, dz: number, alpha: number,
      age: number, jet: number, connect: boolean) {
    for (let j = 0; j < columns; j++) {
      const u = j * 2 / (columns - 1) - 1
      const px = x + u * dx, pz = z + u * dz
      const i = this.vertex++
      this.positions.setXYZ(i, px, this.height(px, pz) + .014, pz)
      this.bands.setXYZW(i, u, alpha, age, jet)
      if (connect && j) {
        const a = i - columns - 1
        this.indices.setXYZ(this.index, a, a + 1, i)
        this.indices.setXYZ(this.index + 3, a, i, i - 1)
        this.index += 6
      }
    }
  }

  private strip(side: number, time: number) {
    if (!this.count) return
    const last = this.at(this.count - 1)
    const live = this.writing && this.current.born > last.born
    for (let i = 0; i < this.count + Number(live); i++) {
      const p = i === this.count ? this.current : this.at(i)
      const age = (time - p.born) / wakeLifetime
      const strength = Math.min(1, Math.abs(p.speed) / this.maxSpeed)
      const outward = side / Math.hypot(p.dx, p.dz)
      const nx = p.dx * outward, nz = p.dz * outward
      const spread = age * (.53 + 3.45 * strength)
      const half = .14 + .2 * strength + age * .25
      const opacity = (.36 + strength * .64) * (p.speed < 0 ? .43 : 1)
      const detached = i < this.count && (i + 1 < this.count ? this.at(i + 1).start : !this.writing)
      const tail = p.start || detached ? 0 : 1 - MathUtils.smoothstep(age, .08, 1)
      this.row(p.x + side * p.dx + nx * spread, p.z + side * p.dz + nz * spread,
        nx * half, nz * half, opacity * tail, age, 0, i > 0 && !p.start)
    }
  }

  private centreTrail(time: number) {
    if (!this.count) return
    const last = this.at(this.count - 1)
    const live = this.writing && this.current.born > last.born
    for (let i = 0; i < this.count + Number(live); i++) {
      const p = i === this.count ? this.current : this.at(i)
      const age = (time - p.born) / wakeLifetime
      const strength = Math.min(1, Math.abs(p.speed) / 9)
      const half = (.28 + .24 * strength) / Math.hypot(p.dx,p.dz)
      const opacity = (p.speed < 0 ? .4 : 1) * strength * (1 - MathUtils.smoothstep(age, .2, .56))
      this.row(p.x, p.z, p.dx * half, p.dz * half, opacity, age, 2, i > 0 && !p.start)
    }
  }

  private plume(propeller: Object3D, drive: Drive, dt: number) {
    const target = Math.abs(drive.power) * (.73 + .27 * drive.boost) * (drive.power < 0 ? .46 : 1)
    this.wash += (target - this.wash) * (1 - Math.exp(-dt * (target > this.wash ? 14 : 5)))
    if (this.wash < .01) return
    propeller.getWorldPosition(this.jet)
    // Local +Z follows the swivelling engine and is independent of propeller spin.
    const axis = propeller.matrixWorld.elements
    const length = 1 / Math.hypot(axis[8], axis[10])
    const x = axis[8] * length, z = axis[10] * length
    this.jetDirection.set(x, 0, z)
    for (let j = 0; j < washRows; j++) {
      const t = j / (washRows - 1)
      const along = t * (1.25 + this.wash * 2.6) - .27
      const half = .24 + Math.sqrt(t) * (.35 + .8 * this.wash)
      const alpha = this.wash * MathUtils.smoothstep(t, 0, .14) * (1 - MathUtils.smoothstep(t, .1, 1))
      this.row(this.jet.x + x * along, this.jet.z + z * along, z * half, -x * half, alpha, t * .55, 1, j > 0)
    }
  }

  update(stern: readonly [Object3D, Object3D], drive: Drive, time: number, height: Height = flat,
      propeller?: Object3D, turn = 0, reduced = false) {
    const a = stern[0].getWorldPosition(this.port), b = stern[1].getWorldPosition(this.starboard)
    const p = this.current
    const x = (a.x + b.x) * .5, z = (a.z + b.z) * .5
    const elapsed = time - this.lastTime
    // Six ticks at most. Allow for stern swing in addition to forward travel.
    const reach = .08 + Math.min(.1, elapsed) * (this.maxSpeed + 4)
    if (this.lastTime >= 0 && (elapsed < 0 || elapsed >= wakeLifetime ||
      Math.hypot(x - p.x, z - p.z) > reach)) this.reset()
    const dt = this.lastTime < 0 ? 0 : Math.min(.1, elapsed)
    this.lastTime = time
    p.x = x
    p.z = z
    p.dx = (b.x - a.x) * .5
    p.dz = (b.z - a.z) * .5
    p.speed = drive.speed
    p.born = time
    this.record(time)
    this.height = height
    this.vertex = this.index = 0
    this.strip(-1, time)
    this.strip(1, time)
    this.centreTrail(time)
    if (propeller) this.plume(propeller, drive, dt)
    if (!reduced) this.spray.update(p, dt, turn, height, this.maxSpeed, this.jet, this.jetDirection,
      propeller ? this.wash * MathUtils.smoothstep(Math.abs(drive.speed), .4, 9) : 0)
    else if (this.spray.mesh.visible) this.spray.reset()
    this.geometry.setDrawRange(0, this.index)
    this.mesh.visible = this.index > 0
    if (this.mesh.visible) {
      this.mesh.material.uniforms.seconds.value = reduced ? 0 : time
      this.positions.needsUpdate = this.bands.needsUpdate = this.indices.needsUpdate = true
    }
  }
}

// Small camera-facing droplets. The instance matrix packs XY diameter and Z opacity.
class WaterSpray {
  readonly mesh: InstancedMesh
  private pool: { origin: Vector3; velocity: Vector3; size: number; age: number }[]
  private matrix = new Matrix4()
  private cursor = 0
  private bowBudget = 0
  private motorBudget = 0
  private seed = 17
  private readonly shoreDistance: (x: number, z: number) => number

  constructor(low: boolean, shoreDistance: (x: number, z: number) => number = () => Infinity) {
    const limit = low ? 24 : 72
    this.shoreDistance = shoreDistance
    this.pool = Array.from({ length: limit }, () => ({
      origin: new Vector3(), velocity: new Vector3(), size: 0, age: -1,
    }))
    this.mesh = new InstancedMesh(new PlaneGeometry(), new ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 coord;
        varying float opacity;
        void main() {
          vec4 eye = modelViewMatrix * instanceMatrix[3];
          eye.xy += position.xy * vec2(instanceMatrix[0].x,instanceMatrix[1].y);
          coord = 2. * position.xy;
          opacity = instanceMatrix[2].z;
          gl_Position = projectionMatrix * eye;
        }
      `,
      fragmentShader: `
        varying vec2 coord;
        varying float opacity;
        void main() {
          gl_FragColor = vec4(.97,.99,1.,opacity*(1.-smoothstep(.28,1.,dot(coord,coord))));
          #include <colorspace_fragment>
        }
      `,
    }), limit)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.name = 'Boat spray'
    this.reset()
  }

  reset() {
    for (const drop of this.pool) drop.age = -1
    this.bowBudget = this.motorBudget = this.cursor = this.mesh.count = 0
    this.mesh.visible = false
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private emit(x: number, z: number, vx: number, vy: number, vz: number, size: number, age: number, height: Height) {
    if (this.shoreDistance(x, z) <= 0) return
    const drop = this.pool[this.cursor]
    this.cursor = (this.cursor + 1) % this.pool.length
    drop.origin.set(x, height(x, z) + .025, z)
    drop.velocity.set(vx, vy, vz)
    drop.size = size
    drop.age = age
  }

  update(p: Sample, dt: number, turn: number, height: Height, maxSpeed: number,
      jet: Vector3, axis: Vector3, turbulence: number) {
    const intensity = MathUtils.smoothstep(p.speed, 1, maxSpeed)
    if (!intensity && !turbulence && !this.mesh.count) return
    const scale = 1 / Math.hypot(p.dx, p.dz)
    const rx = p.dx * scale, rz = p.dz * scale
    const rate = this.pool.length * intensity * (.67 + .32 * Math.min(1, Math.abs(turn)))
    this.bowBudget += dt * rate
    // Stagger pairs within the render interval, even at the six-tick catch-up limit.
    while (this.bowBudget >= 1) {
      this.bowBudget--
      const lag = this.bowBudget / rate
      for (let side = -1; side <= 1; side += 2) {
        const along = 3.75 + this.random() * .45 - p.speed * lag
        const across = side * (.72 + .07 * this.random())
        const x = p.x + rz * along + rx * across
        const z = p.z - rx * along + rz * across
        const outward = side * (.85 + this.random() * 1.8)
        const forward = p.speed * (.28 + this.random() * .26)
        this.emit(x, z, rx * outward + rz * forward, .7 + this.random() * (1 + intensity),
          rz * outward - rx * forward, .052 + .083 * this.random(), lag - dt, height)
      }
    }
    const motorRate = this.pool.length * .42 * turbulence
    this.motorBudget += motorRate * dt
    while (this.motorBudget >= 1) {
      this.motorBudget--
      const lag = this.motorBudget / motorRate
      const behind = .34 + this.random() * .68
      const across = (this.random() - .5) * .7
      const x = jet.x + axis.x * behind + axis.z * across - rz * p.speed * lag
      const z = jet.z + axis.z * behind - axis.x * across + rx * p.speed * lag
      this.emit(x, z, axis.x * 1.5 + axis.z * across, .72 + this.random() * .9,
        axis.z * 1.5 - axis.x * across, .046 + .055 * this.random(), lag - dt, height)
    }
    let count = 0
    for (let i = 0; i < this.pool.length; i++) {
      const d = this.pool[i]
      if (d.age === -1) continue
      const t = d.age += dt
      const x = d.origin.x + d.velocity.x * t, z = d.origin.z + d.velocity.z * t
      const y = d.origin.y + d.velocity.y * t - 4.905 * t * t
      const above = y - height(x, z)
      const wet = this.shoreDistance(x, z)
      if (above <= 0 || t > .7 || wet <= 0) {
        d.age = -1
        continue
      }
      const opacity = .84 * MathUtils.smoothstep(above, 0, .1) * MathUtils.smoothstep(wet, 0, .18)
      this.matrix.makeScale(d.size, d.size * 1.25, opacity).setPosition(x, y, z)
      this.mesh.setMatrixAt(count++, this.matrix)
    }
    this.mesh.count = count
    this.mesh.visible = count > 0
    if (count) this.mesh.instanceMatrix.needsUpdate = true
  }
}
