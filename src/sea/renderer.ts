import { createVisibility } from './rendering/visibility'
import { raceGrid } from './racing/raceCourse'
import { racePanel } from './racing/raceTiming'
import {
  DirectionalLight, Fog, Group, InstancedMesh, Mesh, NoToneMapping, PCFShadowMap, SRGBColorSpace,
  type Camera, PerspectiveCamera, Scene, WebGLRenderer,
} from 'three'
import { explorationSites, landmarks } from './world/geography'
import { FollowCamera } from './navigation/camera'
import { bindControls } from './navigation/controls'
import { addHarbour } from './harbour'
import { createLaunch } from './boat'
import { type Pose, propulsion, steering, Voyage } from './navigation/simulation'
import { Buoyancy } from './water/waves'
import { Wake, wakeLifetime } from './water/wake'
import { destinations, DockZones, world } from './world/world'
import { safeSpawn } from './navigation/collisions'
import { prepareTravel } from './navigation/chart'
import { bindChart } from './navigation/chartView'
import { Docking } from './navigation/docking'
import { bindDockUI } from './navigation/dockUI'
import { lightHarbour } from './rendering/lighting'
import { createSunlightPass } from './rendering/atmosphere'
import { createShowcase } from './exhibits/showcase'
import { createContact } from './exhibits/contact'
import { createConsole } from './exhibits/skillsConsole'
import { harbourSignals } from './world/harbourSignals'
import { updateTreeFadeFocus } from './vegetation/treeKit'
import { createVegetation } from './vegetation/vegetation'
import type { DockNavigation } from '../app/navigation'

export function mountSea(host: HTMLElement, signal: AbortSignal, onFailure: () => void,
    onFirstFrame: () => void, navigation: DockNavigation, onMode: () => void) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-label', 'Motorboat in the Archipelago. Use WASD or arrows to sail, Space to brake, Shift to boost, E to dock, F for harbour bell, M for chart, R to reset and C to recenter.')
  const context = canvas.getContext('webgl2', { antialias: true })
  if (!context) throw new Error('WebGL2 unavailable')

  const scene = new Scene()
  const camera = new PerspectiveCamera(74, 1, 0.35, 500)
  const voyage = new Voyage(world.home.spawn)
  const zones = new DockZones()
  const timing=racePanel(host,signal)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer: WebGLRenderer | undefined
  let frame: number | undefined
  let previousTime: number | undefined
  let lastWaterFrame: number | undefined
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
        object.customDepthMaterial?.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) material.dispose()
      }
    })
    renderer?.dispose()
    sunlight.dispose()
    if (!context.isContextLost()) context.getExtension('WEBGL_lose_context')?.loseContext()
  }, { once: true })

  renderer = new WebGLRenderer({ canvas, context })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NoToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const inspect = new URLSearchParams(location.search).get('inspect')
  const lowParam = new URLSearchParams(location.search).get('low')
  const low = navigator.hardwareConcurrency <= 4 || lowParam === '1'
  const sunlight = createSunlightPass(renderer, low)
  const lighting = lightHarbour(scene, low)
  const launch = createLaunch()
  scene.add(launch.root)
  const harbour = addHarbour(scene, low)
  const plants = new Group()
  plants.name = 'Coastal vegetation'
  scene.add(plants)
  const vegetation = createVegetation(plants, harbour.vegetation.regions, harbour.vegetation.wind, low, signal)
  const wake = new Wake(propulsion.boostSpeed, low, harbour.shoreline)
  signal.addEventListener('abort', () => wake.reset(), { once: true })
  scene.add(wake.mesh, wake.spray.mesh)
  let debugFrame: ((pose: Pose) => void) | undefined
  let surveyView: Camera | undefined
  let resizeSurvey: ((width: number, height: number) => void) | undefined
  if (import.meta.env.DEV) {
    const debug = new URLSearchParams(location.search).get('debug')
    if(debug==='layout'){
      void import('./debug/worldDebug').then(({createLayoutView})=>{
        if(signal.aborted)return
        const overview=createLayoutView(scene,signal)
        scene.fog=null
        const backdrop=scene.getObjectByName('Layered coastal mountains')
        if(backdrop)backdrop.visible=false
        surveyView=overview.camera
        resizeSurvey=overview.resize
        resizeSurvey(lastWidth,lastHeight)
      })
    }
    if (debug === 'world' || debug === 'survey' || debug === 'terrain') {
      void import('./debug/worldDebug').then(({ addWorldDebug, addSurveyRoutes, createWorldSurvey }) => {
        if (signal.aborted) return
        if (debug !== 'terrain') debugFrame = addWorldDebug(scene, harbour.bounds, signal, debug === 'survey')
        if (debug === 'survey') addSurveyRoutes(scene, harbour.bounds, signal)
        if (debug !== 'world') {
          const survey = createWorldSurvey(harbour.bounds)
          surveyView = survey.camera
          resizeSurvey = survey.resize
          resizeSurvey(lastWidth, lastHeight)
        }
      })
    }
  }
  const motion = new Buoyancy(harbour.sample, steering.maxBank)
  const recoveryMargin = .55
  let lastWaterPose: Pose | undefined = harbour.bounds.clear(voyage.pose, recoveryMargin)
    ? { ...voyage.pose } : undefined
  const freeze = import.meta.env.DEV ? new URLSearchParams(location.search).get('waveTime') : null
  const frozenTime = freeze && Number.isFinite(+freeze) && +freeze >= 0 ? +freeze : undefined
  function floatStep(pose: Pose, speed: number, yawRate: number, time: number, dt: number, boostLift = 0) {
    timing.race.step(pose,time,dt)
    zones.update(pose)
    motion.step(pose, speed, yawRate, frozenTime ?? time, dt, boostLift, voyage.impact)
    harbour.floating.step(pose,speed,dt)
    // Leave a little space to pull away after a reset near a pier or bank.
    if ((!lastWaterPose || Math.hypot(pose.x - lastWaterPose.x, pose.z - lastWaterPose.z) >= .75) &&
        harbour.bounds.clear(pose, recoveryMargin)) lastWaterPose = { ...pose }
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
    lastWaterPose = undefined
    harbour.bounds.contactCount = 0
    zones.current = undefined
    floatStep(voyage.pose, 0, 0, voyage.time, 0)
    follow.reset(voyage.pose, reducedMotion.matches)
    if (spawn === world['open-source'].spawn) follow.showHarbour('shipyard')
    if (spawn === world.projects.spawn) follow.showHarbour('projects')
    if (spawn === world.experience.spawn) follow.showHarbour('experience')
    if (spawn === world.technology.spawn) follow.showHarbour('technology')
    if (spawn === world.lighthouse.spawn) follow.showHarbour('lighthouse')
    wake.reset()
    launch.resetFittings()
    harbour.floating.clearRipples()
    relocated = true
  }
  const chart = bindChart(canvas, signal, navigation, voyage.pose,
    id => prepareTravel(id, harbour.prepare, harbour.bounds), relocate, reducedMotion, onMode, harbour.bounds)
  const menuBtn = host.querySelector<HTMLButtonElement>('#sea-menu-btn')!
  const menu = host.querySelector<HTMLElement>('#sea-menu')!
  const menuPortfolio = menu.querySelector<HTMLAnchorElement>('a[href="#portfolio"]')!
  function setMenu(open: boolean) {
    menu.hidden = !open
    menuBtn.setAttribute('aria-expanded', String(open))
  }
  setMenu(false)
  menuBtn.addEventListener('click', () => setMenu(menu.hidden), { signal })
  menu.querySelector('#menu-map')!.addEventListener('click', () => { setMenu(false); chart.open() }, { signal })
  menu.querySelector('#menu-reset')!.addEventListener('click', () => { setMenu(false); controls.respawn(); canvas.focus({ preventScroll: true }) }, { signal })
  menu.querySelector('#menu-recenter')!.addEventListener('click', () => { setMenu(false); controls.centerView() }, { signal })
  host.addEventListener('pointerdown', e => {
    if (!menu.hidden && !menu.contains(e.target as Node) && e.target !== menuBtn) setMenu(false)
  }, { signal })
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !menu.hidden) {
      e.preventDefault()
      e.stopPropagation()
      setMenu(false)
      canvas.focus({ preventScroll: true })
    }
  }, { signal, capture: true })
  const signals = harbourSignals(scene, host, signal, camera, canvas, {
    zones,
    onExplore: target => dock.interact(target),
    onMap: () => { setMenu(false); chart.open() },
    onQuickPortfolio: () => { setMenu(false); menuPortfolio.click() },
  })
  canvas.addEventListener('webglcontextlost', onFailure, { signal })

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height || (width === lastWidth && height === lastHeight)) return
    lastWidth = width
    lastHeight = height
    follow.resize(width, height, host.classList.contains('touch'))
    resizeSurvey?.(width, height)
    const pixelRatio = Math.min(devicePixelRatio, low ? 1.25 : 1.75)
    renderer!.setPixelRatio(pixelRatio)
    renderer!.setSize(width, height, false)
    sunlight.resize(width, height, pixelRatio)
  }

  let frameSamples = 0
  let frameWindowStart = 0
  let measuredFps = 0
  function draw(now: number) {
    if (!running || document.hidden || signal.aborted) return
    try {
      if(host.dataset.chart){
        chart.render(renderer!)
        frame=requestAnimationFrame(draw)
        return
      }
      const dt = previousTime === undefined ? 0 : Math.min(0.1, Math.max(0, (now - previousTime) / 1000))
      previousTime = now
      frameSamples++
      if (!frameWindowStart) frameWindowStart = now
      const spanMs = now - frameWindowStart
      if (spanMs >= 500) {
        measuredFps = Math.round(frameSamples * 1000 / spanMs)
        frameSamples = 0
        frameWindowStart = now
      }
      if (lastWaterFrame !== undefined && now - lastWaterFrame >= wakeLifetime * 1000) wake.reset()
      lastWaterFrame = now
      const reset = controls.takeReset()
      if (reset) {
        const spawn = lastWaterPose && harbour.bounds.clear(lastWaterPose, recoveryMargin) ? lastWaterPose
          : safeSpawn(voyage.pose, destinations, harbour.bounds)
        relocate(spawn ?? voyage.pose)
      }
      const input = controls.read()
      const pose = voyage.advance(dt, input, harbour.bounds.resolve, floatStep, docking)
      timing.draw(pose)
      const mode = host.dataset.mode
      dock.sync()
      if(docking.mode==='reading' && docking.destination)chart.visit(docking.destination.id)
      if (host.dataset.mode !== mode) onMode()
      if (!running || signal.aborted) return
      const time = reducedMotion.matches ? 0 : frozenTime ?? voyage.renderTime
      const drive = voyage.renderDrive
      launch.update(pose, voyage.renderSteer, drive, motion.interpolate(voyage.alpha), time, dt, reducedMotion.matches)
      harbour.update(time, launch.root, reducedMotion.matches, launch.visual,pose,drive.speed,dt)
      wake.update(launch.stern, drive, voyage.renderTime, harbour.heightAt,
        launch.propeller, voyage.yawRate, reducedMotion.matches)
      follow.update(pose, drive.speed, dt, reducedMotion.matches,
        docking.mode !== 'undocking' && docking.destination?.id==='home' ? docking.destination.focus : undefined)
      if(scene.fog instanceof Fog){
        scene.fog.near=92+104*follow.trackView
        scene.fog.far=305+75*follow.trackView
      }
      const exhibit = skills(contact(showcase.update(camera,dt,reducedMotion.matches),dt,reducedMotion.matches),dt,reducedMotion.matches)
      const view = contributions(career(exhibit,dt,reducedMotion.matches),dt,reducedMotion.matches)
      if (inspect === 'tree' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 48
        view.updateProjectionMatrix()
        view.position.set(19.2, 5.2, 9.8)
        view.lookAt(13.6, 4.4, 3.6)
      } else if (inspect === 'island' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 46
        view.updateProjectionMatrix()
        view.position.set(5.5, 18.2, -3.5)
        view.lookAt(22.0, 1.4, -25.4)
      } else if (inspect === 'island-back' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 46
        view.updateProjectionMatrix()
        view.position.set(39.0, 18.5, -45.5)
        view.lookAt(22.0, 1.4, -25.4)
      } else if (inspect === 'island-cove' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 46
        view.updateProjectionMatrix()
        view.position.set(9.0, 7.2, -13.0)
        view.lookAt(21.2, 1.5, -24.5)
      } else if (inspect === 'palm' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 46
        view.updateProjectionMatrix()
        view.position.set(9.2, 5.4, -11.8)
        view.lookAt(18.0, 2.9, -23.2)
      } else if (inspect === 'grass' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 44
        view.updateProjectionMatrix()
        view.position.set(14.5, 3.0, -14.8)
        view.lookAt(17.0, 0.35, -19.8)
      } else if (inspect === 'nw' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 48
        view.updateProjectionMatrix()
        view.position.set(-3, 12.5, -24)
        view.lookAt(-23, 2.5, -36)
      } else if (inspect === 'overview' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 52
        view.updateProjectionMatrix()
        view.position.set(12, 32, 36)
        view.lookAt(2, 2, -32)
      } else if (import.meta.env.DEV && inspect === 'submarine' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        const {x,z}=landmarks.base.anchor
        view.fov = 2*Math.atan(Math.max(24.6,33/view.aspect)/196)*180/Math.PI
        view.zoom = 1
        view.updateProjectionMatrix()
        view.position.set(x-60.6,49.6,z+68.2)
        view.lookAt(x,.6,z+7.6)
      } else if (import.meta.env.DEV && inspect === 'waterfall' && view instanceof PerspectiveCamera) {
        view.clearViewOffset()
        view.fov = 48
        view.updateProjectionMatrix()
        view.position.set(45.8, 5.8, 30)
        view.lookAt(45, 2.25, 13)
      }
      vegetation.update(surveyView ?? view, launch.root.position, now)
      // Cut across walls under a short dip to teal. Keep both endpoints live.
      const transition=host.dataset.passage
      if (transition) canvas.style.opacity=transition
      else if(canvas.style.opacity) canvas.style.removeProperty('opacity')
      chart.update(pose, follow.heading)
      signals(pose,time,dt,reducedMotion.matches,docking.mode==='exploring')
      debugFrame?.(pose)
      lighting.update(view.position, pose.x, pose.z, drive.speed, now, relocated || firstFrame)
      relocated = false
      updateTreeFadeFocus(view.position, pose.x, pose.z)
      if (surveyView) {
        renderer!.render(scene, surveyView)
      } else {
        const stats = sunlight.render(scene, view)
        ;(globalThis as Record<string, unknown>).__harbourMetrics = {
          calls: stats.calls,
          triangles: stats.triangles,
          fps: measuredFps,
          low,
          geometries: renderer!.info.memory.geometries,
          textures: renderer!.info.memory.textures,
          vegetation: vegetation.metrics(),
        }
      }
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
  // The exhibit desks added after camera setup need their world transforms
  // before the first clearance ray is cast from the Home launch.
  scene.updateMatrixWorld(true)
  const selectVisible = createVisibility(scene, context, signal)
  scene.onBeforeRender = (_renderer, _scene, view) => selectVisible(view)
  if(import.meta.env.DEV && inspect==='volcano')relocate({...explorationSites.volcano.anchor,yaw:0})
  else if(import.meta.env.DEV && inspect==='race')relocate({...raceGrid,yaw:Math.PI/2})
  else follow.showHarbour()
  resume()
  return {
    present(id: string | undefined, visible: boolean, animate: boolean, chartOpen = false) {
      const changedChart=!!host.dataset.chart!==chartOpen
      if (chartOpen) chart.present(true, voyage.pose)
      dock.setRoute(id, visible && !chartOpen)
      if (!chartOpen) chart.present(false, voyage.pose)
      if (running === animate && !changedChart) return
      running = animate
      if (running) resize()
      else showcase.suspend()
      resume()
    },
  }
}
