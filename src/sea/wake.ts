import { CircleGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three'
import type { Object3D } from 'three'

// Temporary world-space foam flecks. Old marks stay on the course through turns.
const lifetime = 1.65
const capacity = 48

export class Wake {
  mesh = new InstancedMesh(
    new CircleGeometry(1, 7).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0xc4f4ee, transparent: true, opacity: 0.68, depthWrite: false }),
    capacity * 2,
  )
  private trail: { port: Vector3; starboard: Vector3; angle: number; born: number; strength: number }[] = []
  private matrix = new Matrix4()
  private scale = new Vector3()

  private readonly maxSpeed: number

  constructor(maxSpeed: number) {
    this.maxSpeed = maxSpeed
    this.mesh.name = 'Stern foam'
    this.mesh.frustumCulled = false
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.count = 0
  }

  reset() {
    this.trail.length = 0
    this.mesh.count = 0
  }

  update(stern: readonly [Object3D, Object3D], speed: number, time: number, heightAt?: (x: number, z: number) => number) {
    const trail = this.trail
    while (trail.length && time - trail[0].born > lifetime) trail.shift()
    const last = trail.at(-1)
    if (Math.abs(speed) > 0.65 && (!last || time - last.born >= 0.045)) {
      if (trail.length === capacity) trail.shift()
      const port = stern[0].getWorldPosition(new Vector3())
      const starboard = stern[1].getWorldPosition(new Vector3())
      const angle = Math.atan2(starboard.z - port.z, starboard.x - port.x)
      trail.push({ port, starboard, angle, born: time, strength: Math.abs(speed) / this.maxSpeed })
    }
    let index = 0
    for (const point of trail) {
      const age = (time - point.born) / lifetime
      const size = (1 - age) * (0.32 + point.strength)
      const sin = Math.sin(point.angle)
      const cos = Math.cos(point.angle)
      for (const side of [-1, 1]) {
        const origin = side < 0 ? point.port : point.starboard
        const spread = side * age * (1.6 + 2.2 * point.strength + 0.11 * Math.sin(point.born * 17 + side))
        this.matrix.makeRotationY(-point.angle + side * 0.25)
        this.matrix.scale(this.scale.set(0.17 * size, 1, 0.44 * size))
        const x = origin.x + spread * cos, z = origin.z + spread * sin
        this.matrix.setPosition(x, (heightAt?.(x, z) ?? 0) + 0.045, z)
        this.mesh.setMatrixAt(index++, this.matrix)
      }
    }
    this.mesh.count = index
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
