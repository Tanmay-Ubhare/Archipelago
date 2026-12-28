import {
  DirectionalLight, InstancedMesh, Mesh, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, Scene, WebGLRenderer,
} from 'three'
import { FollowCamera } from './camera'
import { bindControls } from './controls'
import { addHarbour } from './harbour'
import { createLaunch } from './boat'
import { type Pose, propulsion, steering, Voyage } from './simulation'
import { Buoyancy } from './waves'
import { Wake } from './wake'
import { destinations, DockZones, world } from './world'
import { safeSpawn } from './collisions'
import { prepareTravel } from './chart'
import { bindChart } from './chartView'
import { addMarkers } from './markers'
import { Docking } from './docking'
import { bindDockUI } from './dockUI'
import { lightHarbour } from './lighting'
import { createShowcase } from './showcase'
import { createContact } from './contact'
import { createConsole } from './skillsConsole'
import { harbourSignals } from './harbourSignals'
import type { DockNavigation } from '../navigation'

export function mountSea(host: HTMLElement, signal: AbortSignal, onFailure: () => void,
    onFirstFrame: () => void, navigation: DockNavigation, onMode: () => void) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Motorboat on the Konkan coast. Use WASD or arrows to steer, Space to brake, Shift to boost and R to reset. Drag to orbit, scroll to zoom and press C to recenter the camera.')
  const context = canvas.getContext('webgl2', { antialias: true })
  if (!context) throw new Error('WebGL2 unavailable')

  const scene = new Scene()
  const camera = new PerspectiveCamera(74, 1, 0.35, 500)
  const voyage = new Voyage(world.home.spawn)
  const zones = new DockZones()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer: WebGLRenderer | undefined
  let frame: number | undefined
  let previousTime: number | undefined
  let firstFrame = true
  let running = true
  let lastWidth = 0
  let lastHeight = 0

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
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const low = navigator.hardwareConcurrency <= 4
  const lighting = lightHarbour(scene, low)
  const launch = createLaunch()
  const wake = new Wake(propulsion.boostSpeed, low)
  signal.addEventListener('abort', () => wake.reset(), { once: true })
  scene.add(launch.root, wake.mesh, wake.spray.mesh)
  const harbour = addHarbour(scene)
  const signals = harbourSignals(scene,host,signal)
  const updateMarkers = addMarkers(scene, camera, signal)
  let debugFrame: ((pose: Pose) => void) | undefined
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === 'world') {
    void import('./worldDebug').then(({ addWorldDebug }) => {
      if (!signal.aborted) debugFrame = addWorldDebug(scene, harbour.bounds, signal)
    })
  }
  const motion = new Buoyancy(harbour.sample, steering.maxBank)
  const freeze = import.meta.env.DEV ? new URLSearchParams(location.search).get('waveTime') : null
  const frozenTime = freeze && Number.isFinite(+freeze) && +freeze >= 0 ? +freeze : undefined
  function floatStep(pose: Pose, speed: number, yawRate: number, time: number, dt: number, boostLift = 0) {
    zones.update(pose)
    motion.step(pose, speed, yawRate, frozenTime ?? time, dt, boostLift, voyage.impact)
    harbour.floating.step(pose,speed,dt)
  }
  floatStep(voyage.pose, 0, 0, voyage.time, 0)
  const follow = new FollowCamera(camera, harbour.obstacles)
  host.prepend(canvas)
  const controls = bindControls(canvas, follow, signal)
  const docking = new Docking()
  const showcase = createShowcase(host,scene,docking,signal)
  const contact = createContact(host,harbour.office,docking,signal)
  const skills = createConsole(host,harbour.pavilion,docking,signal)
  const career = createConsole(host,harbour.careerPavilion,docking,signal,'experience')
  const contributions = createConsole(host,harbour.yardPavilion,docking,signal,'open-source')
  const dock = bindDockUI(canvas, voyage, zones, docking, controls.lock, signal, navigation)
  let relocated = false
  function relocate(spawn: Pose) {
    voyage.reset(spawn)
    harbour.bounds.contactCount = 0
    zones.current = undefined
    floatStep(voyage.pose, 0, 0, voyage.time, 0)
    follow.reset(voyage.pose, reducedMotion.matches)
    wake.reset()
    harbour.floating.clearRipples()
    relocated = true
  }
  const chart = bindChart(canvas, signal, navigation, voyage.pose,
    id => prepareTravel(id, harbour.prepare, harbour.bounds), relocate, reducedMotion, onMode, harbour.bounds)
  canvas.addEventListener('webglcontextlost', onFailure, { signal })

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height || (width === lastWidth && height === lastHeight)) return
    lastWidth = width
    lastHeight = height
    follow.resize(width, height, host.classList.contains('touch'))
    renderer!.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 2))
    renderer!.setSize(width, height, false)
  }

  function draw(now: number) {
    if (!running || document.hidden || signal.aborted) return
    try {
      const dt = previousTime === undefined ? 0 : Math.min(0.1, Math.max(0, (now - previousTime) / 1000))
      previousTime = now
      const reset = controls.takeReset()
      if (reset) {
        const spawn = safeSpawn(voyage.pose, destinations, harbour.bounds)
        // If all registered berths are blocked, stop here instead of teleporting into land.
        relocate(spawn ?? voyage.pose)
      }
      const input = controls.read()
      const pose = voyage.advance(dt, input, harbour.bounds.resolve, floatStep, docking)
      const mode = host.dataset.mode
      dock.sync()
      if (host.dataset.mode !== mode) onMode()
      if (!running || signal.aborted) return
      const time = reducedMotion.matches ? 0 : frozenTime ?? voyage.renderTime
      const drive = voyage.renderDrive
      launch.update(pose, voyage.renderSteer, drive, motion.interpolate(voyage.alpha), time, dt, reducedMotion.matches)
      harbour.update(time, launch.root, reducedMotion.matches, launch.visual,pose,drive.speed,dt)
      wake.update(launch.stern, drive, voyage.renderTime, harbour.heightAt,
        launch.propeller, voyage.yawRate, reducedMotion.matches)
      follow.update(pose, drive.speed, dt, reducedMotion.matches,
        docking.mode === 'undocking' || docking.destination?.id==='projects' ? undefined : docking.destination?.focus)
      const exhibit = skills(contact(showcase.update(camera,dt,reducedMotion.matches),dt,reducedMotion.matches),dt,reducedMotion.matches)
      const view = contributions(career(exhibit,dt,reducedMotion.matches),dt,reducedMotion.matches)
      chart.update(pose, follow.heading)
      signals(pose,time,dt,reducedMotion.matches,docking.mode==='exploring')
      updateMarkers(pose, zones.current, dt, canvas.clientHeight, docking.mode !== 'exploring' || view!==camera)
      debugFrame?.(pose)
      lighting.update(view.position, pose.x, pose.z, drive.speed, now, relocated || firstFrame)
      relocated = false
      renderer!.render(scene, view)
      if (firstFrame) {
        firstFrame = false
        onFirstFrame()
      }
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
  return {
    present(id: string | undefined, visible: boolean, animate: boolean, chartOpen = false) {
      if (chartOpen) chart.present(true, voyage.pose)
      dock.setRoute(id, visible && !chartOpen)
      if (!chartOpen) chart.present(false, voyage.pose)
      animate = animate && !chartOpen
      if (running === animate) return
      running = animate
      if (running) resize()
      else showcase.suspend()
      resume()
    },
  }
}
