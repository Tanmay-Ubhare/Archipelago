import {
  Color, DirectionalLight, Fog, HemisphereLight, InstancedMesh, Mesh, PCFShadowMap,
  PerspectiveCamera, Scene, WebGLRenderer,
} from 'three'
import { FollowCamera } from './camera'
import { bindControls } from './controls'
import { addHarbour } from './harbour'
import { createLaunch } from './boat'
import { type Pose, propulsion, steering, Voyage } from './simulation'
import { Buoyancy } from './waves'
import { Wake } from './wake'

export function mountSea(host: HTMLElement, signal: AbortSignal, onFailure: () => void) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Motorboat on the Konkan coast. Use WASD or arrows to steer, Space to brake, Shift to boost and R to reset. Drag to orbit, scroll to zoom and press C to recenter the camera.')
  const context = canvas.getContext('webgl2', { antialias: true })
  if (!context) throw new Error('WebGL2 unavailable')

  const scene = new Scene()
  const camera = new PerspectiveCamera(74, 1, 0.35, 500)
  const voyage = new Voyage()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer: WebGLRenderer | undefined
  let frame: number | undefined
  let previousTime: number | undefined

  function pause() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    previousTime = undefined
    voyage.pause()
  }

  signal.addEventListener('abort', () => {
    pause()
    canvas.remove()
    scene.traverse(object => {
      if (object instanceof DirectionalLight) object.shadow.dispose()
      if (object instanceof InstancedMesh) object.dispose()
      if (object instanceof Mesh) {
        object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) material.dispose()
      }
    })
    renderer?.dispose()
    if (!context.isContextLost()) context.getExtension('WEBGL_lose_context')?.loseContext()
  }, { once: true })

  renderer = new WebGLRenderer({ canvas, context })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  scene.background = new Color(0xffefd1)
  scene.fog = new Fog(0xd7e6df, 48, 156)
  const sun = new DirectionalLight(0xffdfaa, 2.2)
  sun.position.set(-28, 35, -13)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 90 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.radius = 4
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 0.024
  const bounce = new DirectionalLight(0xffefdf, 0.93)
  bounce.position.set(9, 4, 18)
  const launch = createLaunch()
  const wake = new Wake(propulsion.boostSpeed)
  scene.add(sun, sun.target, bounce, new HemisphereLight(0xe2f3ff, 0x9bbed1, 1.68), launch.root, wake.mesh)
  const harbour = addHarbour(scene)
  const motion = new Buoyancy(harbour.sample, steering.maxBank)
  const freeze = import.meta.env.DEV ? new URLSearchParams(location.search).get('waveTime') : null
  const frozenTime = freeze && Number.isFinite(+freeze) && +freeze >= 0 ? +freeze : undefined
  function floatStep(pose: Pose, speed: number, yawRate: number, time: number, dt: number, boostLift = 0) {
    motion.step(pose, speed, yawRate, frozenTime ?? time, dt, boostLift)
  }
  floatStep(voyage.pose, 0, 0, voyage.time, 0)
  const follow = new FollowCamera(camera, harbour.obstacles)
  host.prepend(canvas)
  const controls = bindControls(canvas, follow, signal)
  canvas.addEventListener('webglcontextlost', onFailure, { signal })

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    follow.resize(width, height, host.classList.contains('touch'))
    renderer!.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer!.setSize(width, height, false)
  }

  function draw(now: number) {
    if (document.hidden || signal.aborted) return
    try {
      const dt = previousTime === undefined ? 0 : Math.min(0.1, Math.max(0, (now - previousTime) / 1000))
      previousTime = now
      const reset = controls.takeReset()
      if (reset) {
        voyage.reset()
        floatStep(voyage.pose, 0, 0, voyage.time, 0)
        follow.reset()
        wake.reset()
      }
      const input = controls.read()
      const pose = voyage.advance(dt, input, harbour.bounds.resolve, floatStep)
      const time = reducedMotion.matches ? 0 : frozenTime ?? voyage.renderTime
      const drive = voyage.renderDrive
      launch.update(pose, voyage.renderSteer, drive, motion.interpolate(voyage.alpha), time, dt, reducedMotion.matches)
      harbour.update(time, launch.root, reducedMotion.matches, launch.visual)
      wake.update(launch.stern, drive.speed, voyage.renderTime, harbour.heightAt)
      follow.update(pose, drive.speed, dt, reducedMotion.matches)
      sun.target.position.set(pose.x, 0, pose.z)
      sun.position.set(pose.x - 28, 35, pose.z - 13)
      renderer!.render(scene, camera)
      frame = requestAnimationFrame(draw)
    } catch {
      onFailure()
    }
  }

  function resume() {
    pause()
    if (!document.hidden) draw(performance.now())
  }
  window.addEventListener('resize', resize, { signal })
  document.addEventListener('visibilitychange', resume, { signal })
  resize()
  resume()
}
