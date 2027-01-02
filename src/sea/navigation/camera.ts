import { raceGrid } from '../racing/raceCourse.ts'
import { InstancedMesh, Matrix4, Mesh, MathUtils, Raycaster, Vector3, type Intersection, type Object3D, type PerspectiveCamera } from 'three'
import { explorationSites, landmarks } from '../world/geography.ts'
import { channel } from '../world/world.ts'
import { angleDelta, propulsion, type Pose } from './simulation.ts'

export function frameHarbour(camera: PerspectiveCamera, width: number, height: number, touch = false) {
  const wide = MathUtils.smoothstep(width / height, 0.46, 1.6)
  const pitch = MathUtils.degToRad(52 + 3 * wide)
  const yaw = MathUtils.degToRad(1 + 2 * wide)
  const distance = 58 - 2 * wide
  const horizontal = distance * Math.cos(pitch)
  const anchor = touch ? 0.55 + 0.035 * wide : 0.58 + 0.025 * wide
  camera.position.set(horizontal * Math.sin(yaw), distance * Math.sin(pitch), horizontal * Math.cos(yaw))
  camera.lookAt(0, 0, 0)
  camera.fov = 54 - 7 * wide
  // Shift the principal point to leave room ahead without tilting the boat out of view.
  camera.setViewOffset(width, height, 0, (0.5 - anchor) * height, width, height)
  camera.updateMatrixWorld()
  return { distance, pitch, yaw }
}

// A sparse set of surface points lets the boom anticipate the sides of an
// obstacle. The final sightline check still uses the actual harbour meshes.
const cellSize = 8
type ObstacleCell = { points: Float32Array, x: number, y: number, z: number, radius: number }

function sampleObstacles(obstacles: Object3D[]) {
  const cells=new Map<number,number[]>()
  const seen = new Set<number>()
  const matrix = new Matrix4()
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), p = new Vector3()
  function sample() {
    if (p.y < .7 || p.y > 40) return
    const key = Math.round(p.x * 2) * 1000000 + Math.round(p.z * 2) * 100 + Math.round(p.y * 2)
    if (seen.has(key)) return
    seen.add(key)
    const id=Math.floor(p.x/cellSize)*1024+Math.floor(p.z/cellSize)
    let points=cells.get(id)
    if(!points)cells.set(id,points=[])
    points.push(p.x,p.y,p.z)
  }
  for (const root of obstacles) {
    root.updateWorldMatrix(true, true)
    root.traverse(mesh => {
      if (!(mesh instanceof Mesh) || mesh.userData.ignoreCamera) return
      // Let Mesh.raycast reject misses before walking the triangles of
      // each rigid prop. Animated vertex buffers must keep their own bounds.
      if (mesh.userData.staticInstances && !mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
      const { index, attributes: { position } } = mesh.geometry
      const count = mesh instanceof InstancedMesh ? mesh.count : 1
      for (let i = 0; i < count; i++) {
        if (mesh instanceof InstancedMesh) {
          mesh.getMatrixAt(i, matrix)
          matrix.premultiply(mesh.matrixWorld)
        } else matrix.copy(mesh.matrixWorld)
        for (let j = 0; j < (index?.count ?? position.count); j += 3) {
          a.fromBufferAttribute(position, index ? index.getX(j) : j).applyMatrix4(matrix)
          b.fromBufferAttribute(position, index ? index.getX(j + 1) : j + 1).applyMatrix4(matrix)
          c.fromBufferAttribute(position, index ? index.getX(j + 2) : j + 2).applyMatrix4(matrix)
          if (Math.max(a.y, b.y, c.y) < .7) continue
          b.sub(a)
          c.sub(a)
          // Cap subdivision of large, distant headland faces.
          const rows = MathUtils.clamp(Math.ceil(Math.max(b.length(), c.length())), 1, 8)
          for (let u = 0; u <= rows; u++) {
            for (let v = 0; v <= rows - u; v++) {
              p.copy(a).addScaledVector(b, u / rows).addScaledVector(c, v / rows)
              sample()
            }
          }
        }
      }
    })
  }
  const index = new Map<number, ObstacleCell>()
  for (const [id, values] of cells) {
    const points = new Float32Array(values)
    const u = Math.round(id / 1024), v = id - u * 1024
    const x = (u + .5) * cellSize, z = (v + .5) * cellSize
    let bottom = Infinity, top = -Infinity
    for (let i = 1; i < points.length; i += 3) {
      bottom = Math.min(bottom, points[i])
      top = Math.max(top, points[i])
    }
    const y = (top + bottom) / 2
    const radius = Math.hypot(cellSize / 2, cellSize / 2, top - y)
    index.set(id, { points, x, y, z, radius })
  }
  return index
}

type HarbourSite = 'home' | 'shipyard' | 'projects' | 'experience' | 'technology' | 'lighthouse'
const harbourPitch = MathUtils.degToRad(30.6)
const minPitch = MathUtils.degToRad(25)
const maxPitch = MathUtils.degToRad(65)
const damping = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

export class FollowCamera {
  private camera: PerspectiveCamera
  private obstacles: Object3D[]
  private samples: ReturnType<typeof sampleObstacles>
  private nearby: ObstacleCell[] = []
  private sampleCentre = new Vector3(Infinity, 0, 0)
  private ray = new Raycaster()
  private hits: Intersection[] = []
  private focus = new Vector3()
  private direction = new Vector3()
  private eye = new Vector3()
  private lastProbe = new Vector3(Infinity, 0, 0)
  private lastBoat = new Vector3(Infinity, 0, 0)
  private clearance = Infinity
  private base = { distance: 19, pitch: 0, yaw: 0 }
  private yaw = 0
  get heading() { return -this.yaw }
  private bearing = 0
  private manual = false
  private elevation = 0
  private pitch = 0
  private lift = 0
  private distance = 19
  private zoomScale = 1
  private recovery = 0
  private snap = false
  private lead = 0
  private framingDistance = 9
  private baseOffsetY = 0
  private dockBlend = 0
  private manualTimer = 0
  private arrival = false
  private arrivalBlend = 0
  private marketBlend = 0
  private coveBlend = 0
  private volcanoBlend = 0
  private ruinsBlend = 0
  private slurperBlend = 0
  private ridgeBlend = 0
  private mineBlend = 0
  get trackView(){return this.onGrid?this.ridgeBlend:0}
  private onGrid=false
  private harbourSite: HarbourSite = 'home'

  // Look back at the waterfront until the helm or orbit controls take over.
  showHarbour(site: HarbourSite = 'home') {
    this.harbourSite = site
    this.arrival = true
    this.arrivalBlend = 1
    const heading = {home:140, shipyard:-35, projects:40, experience:-54, technology:-39, lighthouse:-47}
    this.yaw = this.bearing = MathUtils.degToRad(heading[site])
    this.pitch = this.elevation = harbourPitch
    this.lastProbe.x = Infinity
  }

  constructor(camera: PerspectiveCamera, obstacles: Object3D[]) {
    this.camera = camera
    this.obstacles = obstacles
    this.samples = sampleObstacles(obstacles)
  }

  resize(width: number, height: number, touch = false) {
    const initial = !this.base.pitch
    this.base = frameHarbour(this.camera, width, height, touch)
    this.baseOffsetY = this.camera.view!.offsetY
    this.framingDistance = Math.max(9, 4.15 / (this.camera.aspect * Math.tan(MathUtils.degToRad(this.camera.fov / 2))))
    if (initial) this.reset()
    else if (!this.manual) this.elevation = this.base.pitch
    this.lastProbe.x = Infinity
  }

  reset(pose?: Pose, reduced = false) {
    this.arrival = false
    this.arrivalBlend = 0
    this.marketBlend = 0
    this.coveBlend = 0
    this.volcanoBlend = 0
    this.ruinsBlend = 0
    this.slurperBlend = 0
    this.ridgeBlend = 0
    this.mineBlend = 0
    this.harbourSite = 'home'
    this.dockBlend = 0
    this.manualTimer = 0
    this.snap = !!pose
    this.focus.set(pose?.x ?? 0, 0, pose?.z ?? 0)
    this.lead = this.lift = this.recovery = 0
    this.yaw = this.bearing = this.base.yaw - (reduced ? 0 : pose?.yaw ?? 0)
    this.pitch = this.elevation = this.base.pitch
    this.manual = false
    this.zoomScale = 1
    this.distance = this.base.distance
    this.camera.zoom = 1
    if (this.camera.view) {
      this.camera.view.offsetX = 0
      this.camera.view.offsetY = this.baseOffsetY
    }
    this.camera.updateProjectionMatrix()
    this.lastProbe.x = Infinity
  }

  recenter() {
    this.arrival = false
    this.manual = false
    this.manualTimer = 0
    this.elevation = this.base.pitch
    this.zoomScale = 1
  }

  orbit(dx: number, dy: number) {
    if (!dx && !dy) return
    this.arrival = false
    if (!this.manual) {
      this.bearing = this.yaw
      this.elevation = this.pitch
      this.manual = true
    }
    this.manualTimer = 0
    this.bearing -= dx * 0.007
    this.elevation = MathUtils.clamp(this.elevation + dy * 0.005, minPitch, maxPitch)
  }

  zoom(pixels: number) {
    this.scaleZoom(Math.exp(pixels * 0.0012))
  }

  scaleZoom(ratio: number) {
    this.manualTimer = 0
    this.zoomScale = MathUtils.clamp(this.zoomScale * ratio, 0.55, 1.85)
  }

  private aim(pitch: number, arm: number) {
    const cos = Math.cos(pitch)
    this.direction.set(Math.sin(this.yaw) * cos, Math.sin(pitch), Math.cos(this.yaw) * cos)
    this.eye.copy(this.focus).addScaledVector(this.direction, arm)
  }

  // Only points below the tallest landmark can obstruct the boom. Keep a margin for the
  // anticipation corridor and refresh only after five metres of travel.
  private selectNearby() {
    if (this.sampleCentre.distanceToSquared(this.focus) < 25) return
    this.sampleCentre.copy(this.focus)
    this.nearby.length = 0
    const { x, z } = this.focus
    for (let u = Math.floor((x - 86) / cellSize); u <= Math.floor((x + 86) / cellSize); u++) {
      for (let v = Math.floor((z - 86) / cellSize); v <= Math.floor((z + 86) / cellSize); v++) {
        const cell = this.samples.get(u * 1024 + v)
        if (cell) this.nearby.push(cell)
      }
    }
  }

  private elevationMargin() {
    // Raise the view over nearby rocks and piers before they can force a
    // close zoom. Weight by bearing so a passing edge doesn't change pitch.
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw)
    let lift = 0
    const reach = 11 + cellSize / 2
    for (const cell of this.nearby) {
      if (Math.abs(cell.x - this.focus.x) > reach || Math.abs(cell.z - this.focus.z) > reach) continue
      const points = cell.points
      for (let i = 0; i < points.length; i += 3) {
        const x = points[i] - this.focus.x, z = points[i + 2] - this.focus.z
        const r2 = x * x + z * z
        if (r2 > 121) continue
        const along = x * sin + z * cos
        if (along <= 0) continue
        const side = Math.abs(x * cos - z * sin)
        if (side >= 3.2) continue
        const weight = (1 - MathUtils.smoothstep(side, 1, 3.2)) *
          (1 - MathUtils.smoothstep(r2, 49, 121)) * Math.min(1, along)
        const height = points[i + 1]
        // Tall walls can be clear of the centre ray yet hide half the stern.
        // Give an overhead view enough room to see past their upper edge.
        const clearance = 2.45 * MathUtils.smoothstep(height,7,10) * MathUtils.smoothstep(this.pitch,.65,.9)
        const required = Math.min(maxPitch, Math.atan2(height + .55, Math.max(.1, along - clearance)))
        lift = Math.max(lift, (required - this.pitch) * weight)
      }
    }
    return lift
  }

  private anticipate(arm: number) {
    const dir = this.direction
    let safe = arm
    const overhead = MathUtils.smoothstep(this.pitch, .65, .9)
    // Reject a cell only when its whole sphere misses the widest part
    // of the boom corridor. The exact per-point clearance stays unchanged.
    const width = MathUtils.lerp(2.5 + (arm + 1) * .32, 2.7, overhead)
    for (const { points, x: cx, y, z: cz, radius } of this.nearby) {
      const dx = cx - this.focus.x, dz = cz - this.focus.z
      const projection = dx * dir.x + y * dir.y + dz * dir.z
      if (projection + radius < 3 || projection - radius > safe + 1) continue
      if (dx * dx + y * y + dz * dz - projection * projection > (radius + width) ** 2) continue
      for (let i = 0; i < points.length; i += 3) {
        const x = points[i] - this.focus.x, z = points[i + 2] - this.focus.z, y = points[i + 1]
        const along = x * dir.x + y * dir.y + z * dir.z
        if (along < 3 || along > safe + 1) continue
        const sx = points[i] - this.sampleCentre.x, sz = points[i + 2] - this.sampleCentre.z
        if (sx * sx + sz * sz > 86 * 86) continue
        const gap = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along))
        // The safety corridor widens with distance to allow time to retract.
        // Low deck edges well below the boom cannot obstruct its sightline.
        if(y<2.5 && gap>2.8)continue
        const weight = MathUtils.smoothstep(gap, 1, MathUtils.lerp(2.5 + along * .32, 2.7, overhead))
        const stop = Math.max(8, along - 1)
        safe = Math.min(safe, stop + (arm - stop) * weight)
      }
    }
    return safe
  }

  private probe(pose: Pose) {
    const { origin, direction } = this.ray.ray
    origin.set(pose.x, 0.55, pose.z)
    direction.subVectors(this.eye, origin)
    this.ray.far = direction.length() + 0.7
    direction.normalize()
    this.hits.length = 0
    this.ray.intersectObjects(this.obstacles, true, this.hits)
    const hit = this.hits[0]
    return hit ? hit.point.dot(this.direction) - this.focus.dot(this.direction) - 0.85 : Infinity
  }

  update(pose: Pose, speed: number, seconds: number, reduced: boolean, exhibit?: Pick<Pose, 'x' | 'z'>) {
    const berthYaw = this.harbourSite === 'experience' || this.harbourSite === 'lighthouse' ? Math.PI / 2 : this.harbourSite === 'projects' ? Math.PI : 0
    if (this.arrival && (Math.abs(speed) > .04 || Math.abs(angleDelta(berthYaw, pose.yaw)) > .01 || exhibit)) {
      this.recenter()
      if (reduced) this.yaw = this.base.yaw
    }
    if (this.arrival) this.elevation = harbourPitch
    const view = this.camera.view!
    const panel = view.width >= 900 && view.height >= 540 ? MathUtils.clamp(view.width * .37, 440, 540) : 0
    this.dockBlend += (Number(!!exhibit) - this.dockBlend) * (reduced ? 1 : damping(6, seconds))
    if (this.dockBlend < .001) this.dockBlend = 0
    const blend = reduced ? 0 : this.dockBlend
    const follow = damping(9, seconds)
    const manual = damping(13, seconds)
    // Compensate for follow lag and ease the gaze ahead along signed travel.
    const look = reduced || this.manual ? 0 :
      MathUtils.clamp(speed * 0.095, -1.5, 1.5) * MathUtils.smoothstep(this.distance, 9, 17)
    this.lead += (look - this.lead) * damping(5, seconds)
    const ahead = this.lead + speed / 9
    const lookX = exhibit ? (exhibit.x - pose.x) * .24 * blend : 0
    const lookZ = exhibit ? (exhibit.z - pose.z) * .24 * blend : 0
    this.focus.x += (pose.x + lookX + ahead * Math.sin(pose.yaw) - this.focus.x) * follow
    this.focus.z += (pose.z + lookZ - ahead * Math.cos(pose.yaw) - this.focus.z) * follow

    if (this.manual && !exhibit && !reduced) {
      this.manualTimer += Math.abs(speed) > 1 ? seconds : seconds * .25
      if (this.manualTimer >= 9) this.recenter()
    }
    if (exhibit && !reduced) {
      const towardShore=Math.atan2(pose.x-exhibit.x,pose.z-exhibit.z)
      this.yaw += angleDelta(this.yaw, towardShore) * damping(4, seconds)
    } else if (this.manual || this.arrival) {
      this.yaw += angleDelta(this.yaw, this.bearing) * manual
    } else {
      this.yaw += angleDelta(this.yaw, this.base.yaw - (reduced ? 0 : pose.yaw)) * damping(5, seconds)
    }
    this.pitch += (MathUtils.lerp(this.elevation, this.base.pitch, blend) - this.pitch) * manual
    const boost = reduced ? 0 : MathUtils.clamp(speed - propulsion.cruiseSpeed, 0,
      propulsion.boostSpeed - propulsion.cruiseSpeed) * 0.22
    const arm = MathUtils.lerp(Math.max(this.framingDistance, this.base.distance * this.zoomScale) + boost, 30, blend)
    this.selectNearby()
    const lift = this.elevationMargin()
    this.lift += (lift - this.lift) * damping(lift > this.lift ? 15 : 5, seconds)
    if (this.snap) this.lift = lift
    if (this.lift < .001) this.lift = 0
    this.aim(Math.min(maxPitch, this.pitch + this.lift), Math.max(arm, this.distance))
    const preferred = this.anticipate(arm)
    if (this.snap) {
      this.distance = preferred
      this.snap = false
    }
    if (this.lastProbe.distanceToSquared(this.eye) > 0.01 ||
        Math.hypot(pose.x - this.lastBoat.x, pose.z - this.lastBoat.z) > .1 ||
        Math.abs(pose.yaw - this.lastBoat.y) > .035) {
      this.lastProbe.copy(this.eye)
      this.lastBoat.set(pose.x, pose.yaw, pose.z)
      this.clearance = this.probe(pose)
    }

    // Retract before the near plane enters geometry. Brief gaps between palm
    // leaves should not pump the camera back out.
    if (this.clearance < this.distance) {
      this.distance = Math.max(0.8, this.clearance)
      this.recovery = .18
    } else {
      this.recovery = Math.max(0, this.recovery - seconds)
    }
    if (preferred < this.distance || !this.recovery) {
      this.distance += (Math.min(preferred, Math.max(0.8, this.clearance)) - this.distance) *
        damping(preferred < this.distance ? 16 : 5, seconds)
    }
    // The ray from the launch to a shortened boom has a different slope
    // from the full arm. Check it too when passing below a canopy.
    if (this.distance < arm - .01) {
      this.eye.copy(this.focus).addScaledVector(this.direction, this.distance)
      const limit = this.probe(pose)
      if (limit < this.distance) {
        this.distance = Math.max(.8, limit)
        this.recovery = .18
      }
    }
    // At very close range on portrait screens, centre the entire silhouette
    // (including the motor) and allow a small amount of extra horizontal room.
    const tight = 1 - MathUtils.smoothstep(this.distance, 7.5, this.framingDistance)
    const portrait = tight * (1 - MathUtils.smoothstep(this.camera.aspect, .46, .7))
    // A close quay contact can push the camera under the crane hook. Keep
    // the transom framed even when the sightline forces a very short arm.
    const clearanceDistance = MathUtils.lerp(12.5, 19, 1 - MathUtils.smoothstep(this.camera.aspect, .46, .8))
    // A longer lens keeps the quay and the near arch at comparable scales.
    // Ease back to the ordinary boom along the same sightline on departure.
    this.arrivalBlend = this.arrival ? 1 : reduced ? 0 : this.arrivalBlend * Math.exp(-6 * seconds)
    if (this.arrivalBlend < .001) this.arrivalBlend = 0
    const arrival = this.arrivalBlend
    const {dock,anchor}=explorationSites.fishing
    const stopped=!reduced && !this.manual && !arrival && !exhibit && Math.abs(speed)<.08
    const stop=explorationSites.wreck.anchor
    const lookingWest=stopped && Math.hypot(pose.x-stop.x,pose.z-stop.z)<3.6 &&
      Math.abs(angleDelta(-Math.PI/2,pose.yaw))<.82
    this.coveBlend+=(Number(lookingWest)-this.coveBlend)*(reduced?1:damping(lookingWest?3.25:8,seconds))
    if(this.coveBlend<.001)this.coveBlend=0
    if(this.coveBlend>.999)this.coveBlend=1
    const cove=this.coveBlend
    const volcano=explorationSites.volcano.anchor
    const lookingNorth=stopped && Math.hypot(pose.x-volcano.x,pose.z-volcano.z)<3.6 &&
      Math.abs(angleDelta(0,pose.yaw))<.82
    this.volcanoBlend+=(Number(lookingNorth)-this.volcanoBlend)*(reduced?1:damping(lookingNorth?3.25:8,seconds))
    if(this.volcanoBlend<.001)this.volcanoBlend=0
    if(this.volcanoBlend>.999)this.volcanoBlend=1
    const fire=this.volcanoBlend
    const lagoon=explorationSites.ruins.anchor
    const facingTemple=stopped && Math.hypot(pose.x-lagoon.x,pose.z-lagoon.z)<3.6 &&
      Math.abs(angleDelta(0,pose.yaw))<.82
    this.ruinsBlend+=(Number(facingTemple)-this.ruinsBlend)*(reduced?1:damping(facingTemple?3.25:8,seconds))
    if(this.ruinsBlend<.001)this.ruinsBlend=0
    if(this.ruinsBlend>.999)this.ruinsBlend=1
    const ruins=this.ruinsBlend
    const slurperStop=explorationSites.slurper.anchor
    // Leave room to brake after the chart clears the offshore waypoint.
    const watchingSlurper=stopped && Math.hypot(pose.x-slurperStop.x,pose.z-slurperStop.z)<12.5
    this.slurperBlend+=(Number(watchingSlurper)-this.slurperBlend)*(reduced?1:damping(watchingSlurper?4.2:8,seconds))
    if(this.slurperBlend<.001)this.slurperBlend=0
    if(this.slurperBlend>.999)this.slurperBlend=1
    const slurper=this.slurperBlend
    const atollStop=explorationSites.atoll.anchor
    const atoll=Math.hypot(pose.x-atollStop.x,pose.z-atollStop.z)<14
    const grid=Math.hypot(pose.x-raceGrid.x,pose.z-raceGrid.z)<13
    this.onGrid=grid
    const southStop=grid?raceGrid:atoll?atollStop:explorationSites.ridge.anchor
    const facingSouthStop=stopped && Math.hypot(pose.x-southStop.x,pose.z-southStop.z)<3.6 &&
      Math.abs(angleDelta(grid?Math.PI/2:Math.PI,pose.yaw))<.82
    this.ridgeBlend+=(Number(facingSouthStop)-this.ridgeBlend)*(reduced?1:damping(facingSouthStop?3.25:8,seconds))
    if(this.ridgeBlend<.001)this.ridgeBlend=0
    if(this.ridgeBlend>.999)this.ridgeBlend=1
    const ridge=this.ridgeBlend
    const inlet=explorationSites.submarine.anchor
    const naval=Math.hypot(pose.x-inlet.x,pose.z-inlet.z)<14
    const northStop=naval?inlet:explorationSites.mine.anchor
    const facingNorthStop=stopped && Math.hypot(pose.x-northStop.x,pose.z-northStop.z)<3.6 &&
      Math.abs(angleDelta(0,pose.yaw))<.92
    this.mineBlend+=(Number(facingNorthStop)-this.mineBlend)*(reduced?1:damping(facingNorthStop?3.25:8,seconds))
    if(this.mineBlend<.001)this.mineBlend=0
    if(this.mineBlend>.999)this.mineBlend=1
    const mine=this.mineBlend
    const watching=stopped &&
      Math.hypot(pose.x-dock.x,pose.z-dock.z)<3.95 && Math.abs(angleDelta(dock.yaw,pose.yaw))<.82
    this.marketBlend+=(Number(watching)-this.marketBlend)*(reduced?1:damping(watching?3.25:8,seconds))
    if(this.marketBlend<.001)this.marketBlend=0
    if(this.marketBlend>.999)this.marketBlend=1
    const market=this.marketBlend
    // The Shipyard berth lies east of the slip. Frame the rail line and sheds
    // together, leaving the launch in the near right of the composition.
    const shipyard = this.harbourSite === 'shipyard' ? arrival : 0
    const extension = (98 - this.distance) * arrival
    const framing = this.harbourSite === 'shipyard' || this.harbourSite === 'technology' ? .79 : .864
    const lens = (this.distance + extension) / MathUtils.lerp(this.distance, this.base.distance * framing * this.zoomScale, arrival)
    const normalZoom = lens * (1 - .16 * portrait) * Math.min(1, this.distance / clearanceDistance)
    const marketZoom = 98 / (this.base.distance * .71 * this.zoomScale) * Math.min(1,this.camera.aspect/1.15)
    // Fit the two outer ledges and leave room for the launch below the lagoon.
    const coveZoom=98*2*Math.tan(MathUtils.degToRad(this.camera.fov/2)) /
      (Math.max(30,39/this.camera.aspect)*this.zoomScale)
    const fireZoom=98*2*Math.tan(MathUtils.degToRad(this.camera.fov/2)) /
      (Math.max(44,48/this.camera.aspect)*this.zoomScale)
    const scenicZoom=MathUtils.lerp(MathUtils.lerp(normalZoom,marketZoom,market),coveZoom,cove)
    const ruinsZoom=98*2*Math.tan(MathUtils.degToRad(this.camera.fov/2)) /
      (Math.max(29,35/this.camera.aspect)*this.zoomScale)
    const northHeight=naval?24.6:26
    const ridgeAndMineZoom=98*2*Math.tan(MathUtils.degToRad(this.camera.fov/2)) /
      (Math.max(northHeight,33/this.camera.aspect)*this.zoomScale)
    const lagoonZoom=MathUtils.lerp(MathUtils.lerp(scenicZoom,fireZoom,fire),ruinsZoom,ruins)
    const slurperZoom=37.6*2*Math.tan(MathUtils.degToRad(this.camera.fov/2)) /
      (Math.max(23,25.5/this.camera.aspect)*this.zoomScale)
    const circuitZoom=197*2*Math.tan(MathUtils.degToRad(this.camera.fov/2)) /
      (Math.max(121,178/this.camera.aspect)*this.zoomScale)
    // The raised trolley is closer to the lens than the quay. Give its
    // westward overhang room on narrow screens as the launch heads north.
    const approach = (1 - MathUtils.smoothstep(Math.hypot(pose.x, pose.z-channel.crane.z), 8, 33)) *
      MathUtils.smoothstep(Math.cos(this.yaw), .6, .98) * (1-arrival) * (1-blend)
    const craneFrame = approach * (1 - MathUtils.smoothstep(this.camera.aspect, .46, .91))
    const scenicFit=MathUtils.lerp(lagoonZoom,grid?circuitZoom:ridgeAndMineZoom,Math.max(ridge,mine))
    const zoom=MathUtils.lerp(scenicFit,slurperZoom,slurper) * (1-.44*craneFrame)
    const offset = -.06 * view.width * (portrait * Math.sin(this.yaw + pose.yaw) + craneFrame) + panel * .5 * this.dockBlend
    const offsetY = (this.baseOffsetY*(1-cove-fire-ruins-ridge-mine-slurper) + view.height * (.039 * arrival + .08 * market)) * MathUtils.smoothstep(this.distance, 6, 14)
    if (this.camera.zoom !== zoom || view.offsetX !== offset || view.offsetY !== offsetY) {
      this.camera.zoom = zoom
      view.offsetX = offset
      view.offsetY = offsetY
      this.camera.updateProjectionMatrix()
    }
    this.camera.position.copy(this.focus).addScaledVector(this.direction, this.distance + extension)
    if(slurper>0){
      const {x,z}=landmarks.slurper.anchor
      this.eye.set(x+8.1,21.6,z-34)
      this.camera.position.lerp(this.eye,slurper)
      this.eye.set(x+2.9,4.6,z-1).lerp(this.focus,1-slurper)
      this.camera.lookAt(this.eye)
    } else if(mine>0){
      const {x,z}=naval?landmarks.base.anchor:landmarks.mine.anchor
      if(naval)this.eye.set(x-60.6,49.6,z+68.2)
      else this.eye.set(x,46.1,z+87.7)
      this.camera.position.lerp(this.eye,mine)
      this.eye.set(x,naval ? .6 : 2.35,naval?z+7.6:z).lerp(this.focus,1-mine)
      this.camera.lookAt(this.eye)
    } else if(ridge>0){
      const {x,z}=atoll?landmarks.atoll.anchor:landmarks.mill.anchor
      if(grid)this.eye.set(-175,111,93)
      else this.eye.set(x,atoll?45.2:46.46,z-87.2)
      this.camera.position.lerp(this.eye,ridge)
      if(grid)this.eye.set(-221,1,-65)
      else this.eye.set(x,atoll ? .48 : 1.74,z)
      this.eye.lerp(this.focus,1-ridge)
      this.camera.lookAt(this.eye)
    } else if(ruins>0){
      const {x,z}=landmarks.ruins.anchor
      this.eye.set(x,49,z+84.87)
      this.camera.position.lerp(this.eye,ruins)
      this.eye.set(x,0,z).lerp(this.focus,1-ruins)
      this.camera.lookAt(this.eye)
    } else if(fire>0){
      const {x,z}=landmarks.fire.anchor
      this.eye.set(x,47,z+88)
      this.camera.position.lerp(this.eye,fire)
      this.eye.set(x,3,z).lerp(this.focus,1-fire)
      this.camera.lookAt(this.eye)
    } else if(cove>0){
      const {x,z}=landmarks.cove.anchor
      this.eye.set(x+87.54,46.75,z)
      this.camera.position.lerp(this.eye,cove)
      this.eye.set(x,2.65,z).lerp(this.focus,1-cove)
      this.camera.lookAt(this.eye)
    } else if(market>0){
      const tx=anchor.x-2.5,tz=anchor.z
      this.eye.set(tx-65.02,51.1,tz+54.35)
      this.camera.position.lerp(this.eye,market)
      this.eye.set(tx,2.3,tz).lerp(this.focus,1-market)
      this.camera.lookAt(this.eye)
    } else if (this.harbourSite === 'lighthouse' && arrival > 0) {
      // Frame the finial and the offshore name board on opposite sides of the cliff.
      const dx = 25.5 * arrival, dy = 6.32 * arrival
      this.camera.position.x += dx
      this.camera.position.y += dy
      this.camera.lookAt(this.focus.x + dx, this.focus.y + dy, this.focus.z)
    } else if (this.harbourSite === 'technology' && arrival > 0) {
      // Look over the footbridge toward the dome and the falls.
      const dy = 5.54 * arrival, dz = -21.8 * arrival
      this.camera.position.y += dy
      this.camera.position.z += dz
      this.camera.lookAt(this.focus.x, this.focus.y + dy, this.focus.z + dz)
    } else if (this.harbourSite === 'experience' && arrival > 0) {
      // The clock, pool and gate share the axis running inland from the T-head.
      const dx = 21.5 * arrival, dy = 4.35 * arrival
      this.camera.position.x += dx
      this.camera.position.y += dy
      this.camera.lookAt(this.focus.x + dx, this.focus.y + dy, this.focus.z)
    } else if (this.harbourSite === 'projects' && arrival > 0) {
      // Aim past the launch at the apron between the crane and the east loading bay.
      const dz = -17 * arrival
      this.camera.position.z += dz
      this.camera.lookAt(this.focus.x, this.focus.y, this.focus.z + dz)
    } else if (shipyard > 0) {
      const wide = MathUtils.smoothstep(this.camera.aspect, .5, 1.5)
      const dx = -(7 + 4 * wide) * shipyard
      const dz = -(8 + 3 * wide) * shipyard
      this.camera.position.x += dx
      this.camera.position.z += dz
      this.camera.lookAt(this.focus.x + dx, this.focus.y, this.focus.z + dz)
    } else this.camera.lookAt(this.focus)
  }
}
