import { physicalKeys } from '../navigation/physicalKeys'
import { Color, Group, Mesh, MeshStandardMaterial, type Camera, type Scene } from 'three'
import { Geometry } from '../terrain/geometry'
import type { Pose } from '../navigation/simulation'
import { lighthouseFrame, type Destination, type DockZones } from './world'
import { coastWind } from '../vegetation/coastWind'
import { limits } from '../navigation/collisions'
import { createDockProps } from './dockProps'

const timber = 0x814c31, brass = 0xc79954, iron = 0x2b4449

export type SignalActions = {
  zones: DockZones
  onExplore: (dock: Destination) => void
  onMap: () => void
  onQuickPortfolio: () => void
}

export function harbourSignals(scene: Scene, host: HTMLElement, signal: AbortSignal, camera: Camera,
    canvas: HTMLCanvasElement, actions: SignalActions) {
  const base = new Geometry()
  const bell = new Geometry()
  base.beveledBox([-11.16, 6, 0], [.16, .66, 3.68], timber)
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10, b = a + Math.PI / 10
    const bands = [[.086, 0], [.14, -.09], [.155, -.32], [.252, -.49], [.267, -.52]]
    for (let j = 0; j < bands.length - 1; j++) {
      const p = (angle: number, k: number): [number, number, number] => [
        Math.cos(angle) * bands[k][0], bands[k][1], Math.sin(angle) * bands[k][0],
      ]
      bell.face(j === 3 ? 0xe3b366 : brass, p(a, j), p(b, j), p(b, j + 1), p(a, j + 1))
    }
  }
  bell.post([0, -.23, 0], [0, -.585, 0], .026, iron)
  bell.rock([0, -.55, 0], [.059, .063, .059], iron)
  const swing = bell.build('Harbour bell', true, .45)
  const bellGlow = new Color(0xffaa3b)
  const bellMaterials: MeshStandardMaterial[] = []
  swing.traverse(obj => {
    if (obj instanceof Mesh && obj.material instanceof MeshStandardMaterial) {
      obj.material.emissive.copy(bellGlow)
      obj.material.emissiveIntensity = 0
      bellMaterials.push(obj.material)
    }
  })
  swing.position.set(-11.62, 5.21, 0)
  swing.scale.setScalar(1.35)

  const station = new Group()
  lighthouseFrame.mount(station)
  const mast = new Geometry()
  mast.post([-59.6, 1.35, 47.02], [-59.6, 4.49, 47.02], .073, iron)
  const flagAnchor = lighthouseFrame.point(-59.6, 47.02)
  const banner = new Geometry()
  banner.face(0xd1873b, [0, 0, 0], [0, 0, 1.02], [0, -.64, 1.02], [0, -.64, 0])
  banner.face(0xffe7bd, [-.01, -.16, .14], [-.01, -.16, .87], [-.01, -.5, .14])
  const flag = banner.build('Hoistable coastal signal', false)
  const rope = new Geometry()
  rope.post([-59.54, 1.4, 47.02], [-59.54, 4.4, 47.02], .018, brass)
  station.add(mast.build('Signal mast', true), flag, rope.build('Signal halyard', false))
  flag.position.set(-59.6, 2.34, 47.02)
  scene.add(base.build('Harbour signal posts', true), swing, station)

  const props = createDockProps(scene, signal)

  const notice = document.createElement('div')
  notice.id = 'harbour-notice'
  notice.className = 'sr-only'
  notice.setAttribute('role', 'status')
  host.append(notice)

  let offered: 'bell' | 'flag' | undefined
  let counter = 0, hoisted = false, feedback = 0
  let bellHover = 0, chartHover = 0, portfolioHover = 0
  const signHover = new Map<Destination, number>()

  const keys = physicalKeys(canvas, camera, () => document.body.dataset.appMode === 'exploration', signal)
  keys(scene, 'Ring harbour bell', [-11.62, 4.79, 0], [1.1, 1.3, 1.15], () => use(),
    state => { bellHover = state; swing.position.y = 5.21 - state * .04 }, () => offered === 'bell')
  keys(scene, 'Toggle signal flag', [flagAnchor.x, 3.3, flagAnchor.z], [1.4, 2.2, 1.4], () => use(),
    () => {}, () => offered === 'flag')

  for (const sign of props.signs) {
    keys(sign.group, 'Explore ' + sign.dock.name, [0, 1.48, 0], [2.4, 1.4, 1.15],
      () => actions.onExplore(sign.dock),
      state => { signHover.set(sign.dock, state) },
      () => actions.zones.current?.id === sign.dock.id)
  }
  keys(props.chartTable, 'Open Archipelago Chart', [0, .85, 0], [2.1, 1.7, 1.5],
    actions.onMap, state => { chartHover = state })
  keys(props.portfolioSign, 'Open Quick Portfolio', [.15, 2.1, 0], [2.9, 3.6, 1.6],
    actions.onQuickPortfolio, state => { portfolioHover = state })

  let audio: AudioContext | undefined
  signal.addEventListener('abort', () => void audio?.close(), { once: true })

  function use() {
    if (!offered || document.body.dataset.appMode !== 'exploration') return
    canvas.focus({ preventScroll: true })
    if (offered === 'bell') {
      counter = 1.75
      if (window.AudioContext && host.dataset.sound !== 'off') {
        audio ??= new AudioContext()
        const now = audio.currentTime
        for (const hz of [786, 1578, 2180]) {
          const tone = audio.createOscillator(), gain = audio.createGain()
          tone.frequency.value = hz
          gain.gain.setValueAtTime(.037, now)
          gain.gain.exponentialRampToValueAtTime(.0001, now + 1.1)
          tone.connect(gain).connect(audio.destination)
          tone.start(); tone.stop(now + 1.15)
        }
      }
    } else hoisted = !hoisted
    feedback = 2.35
    notice.textContent = offered === 'bell' ? 'Harbour bell rung' : hoisted ? 'Signal flag raised' : 'Signal flag lowered'
  }

  window.addEventListener('keydown', event => {
    if (event.code !== 'KeyF' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
    use()
  }, { signal })
  signal.addEventListener('abort', () => { notice.remove() }, { once: true })

  return (pose: Pose, time: number, dt: number, reduced: boolean, exploring: boolean) => {
    offered = !exploring ? undefined : Math.hypot(pose.x, pose.z) < 9 ? 'bell' :
      Math.hypot(pose.x - flagAnchor.x, pose.z - flagAnchor.z) < 9.5 ? 'flag' : undefined

    const bellPulse = offered === 'bell' ? .62 + (reduced ? 0 : .22 * Math.sin(time * 3.5)) : 0
    const bellEmissive = Math.max(bellPulse, bellHover ? .9 : 0)
    for (const mat of bellMaterials) mat.emissiveIntensity = bellEmissive

    for (const sign of props.signs) {
      const near = exploring && actions.zones.current?.id === sign.dock.id
      sign.update(near, signHover.get(sign.dock) ?? 0, time, dt, reduced)
    }
    props.updateChart(pose, exploring ? chartHover : 0, time, dt, reduced)
    props.updatePortfolio(pose, exploring ? portfolioHover : 0, time, dt, reduced)

    counter = Math.max(0, counter - dt)
    swing.rotation.x = reduced ? 0 : Math.sin(counter * 24) * counter * .28
    const target = hoisted ? 4.38 : 2.34
    flag.position.y += (target - flag.position.y) * (reduced ? 1 : 1 - Math.exp(-dt * 5))
    const downwind = Math.atan2(coastWind.x, coastWind.z) - lighthouseFrame.yaw
    flag.rotation.y = downwind + (reduced ? 0 : Math.sin(time * 2.1) * .13)
    feedback = Math.max(0, feedback - dt)
    if (!exploring) feedback = 0
    if (!feedback) {
      const edge = Math.min(pose.x - limits[0], limits[2] - pose.x, pose.z - limits[1], limits[3] - pose.z)
      const message = exploring && edge < 7 ? 'Edge of charted waters · Turn toward the coast' : ''
      if (notice.textContent !== message) notice.textContent = message
    }
  }
}
