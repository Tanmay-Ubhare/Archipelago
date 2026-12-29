import type { FollowCamera } from './camera'
import type { Controls } from './simulation'

const keys = new Set([
  'KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space', 'ShiftLeft', 'ShiftRight', 'KeyR', 'KeyC',
])

// Remap the active part of the radius continuously, keeping diagonals circular.
export function setStick(out: Pick<Controls, 'steer' | 'throttle'>, x: number, y: number) {
  const length = Math.hypot(x, y)
  const gain = length <= .12 ? 0 : Math.min(1, (length - .12) / .88) / length
  out.steer = x * gain
  out.throttle = -y * gain
}

type Contact = { id: number; target: HTMLElement; x: number; y: number }

export function bindControls(canvas: HTMLCanvasElement, camera: FollowCamera, signal: AbortSignal) {
  const host = canvas.parentElement!
  const find = (id: string) => host.querySelector<HTMLElement>('#' + id)!
  const recenter = find('recenter')
  const pad = find('helm'), ring = find('ring'), knob = find('knob')
  const boost = find('boost'), brake = find('brake'), hint = find('sailing-hint')
  const dockAction = find('dock-action')
  const held = new Set<string>()
  const active = new Map<number, Contact>()
  const down = new Set<HTMLElement>()
  const view: Contact[] = []
  const stick = { steer: 0, throttle: 0 }
  const input: Controls = { ...stick, boost: false, brake: false }
  let radius = 1
  let reset = false
  let locked = false

  function finish(id: number) {
    const point = active.get(id)
    if (!point) return
    active.delete(id)
    const { target } = point
    down.delete(target)
    if (target === canvas) view.splice(view.indexOf(point), 1)
    if (target === pad) {
      stick.steer = stick.throttle = 0
      ring.style.transform = knob.style.transform = ''
    }
    if (!view.length || target !== canvas) target.classList.remove('dragging')
    if (target.hasPointerCapture(id)) target.releasePointerCapture(id)
  }
  function clear() {
    held.clear()
    down.clear()
    reset = false
    for (const id of active.keys()) finish(id)
    boost.classList.remove('dragging')
    brake.classList.remove('dragging')
  }
  function respawn() {
    clear()
    recenter.hidden = true
    reset = true
  }
  function centerView() {
    while (view.length) finish(view[0].id)
    camera.recenter()
    recenter.hidden = true
    canvas.focus({ preventScroll: true })
  }

  const coarse = matchMedia('(any-pointer: coarse)')
  function enableTouch() {
    if (host.classList.contains('touch')) return
    host.classList.add('touch')
    hint.textContent = 'Drag the joystick to sail\nDrag water to orbit · Pinch to zoom'
    camera.resize(host.clientWidth, host.clientHeight, true)
  }
  hint.textContent = 'WASD or arrows to steer'
  if (coarse.matches || navigator.maxTouchPoints) enableTouch()
  coarse.addEventListener('change', e => { if (e.matches) enableTouch() }, { signal })
  host.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') enableTouch()
  }, { signal, capture: true })
  const hintKey = host.classList.contains('touch') ? 'helm-touch' : 'helm-keys'
  hint.hidden = false
  try {
    hint.hidden = !!sessionStorage.getItem(hintKey)
    sessionStorage.setItem(hintKey, 'seen')
  } catch { /* Storage is optional. */ }
  const timer = window.setTimeout(() => { hint.hidden = true }, 8500)
  recenter.addEventListener('click', centerView, { signal })
  const recover = find('recover')
  recover.hidden = false
  function recoverBoat() {
    if (locked) return
    respawn()
    canvas.focus({ preventScroll: true })
  }
  find('respawn').addEventListener('click', recoverBoat, { signal })
  recover.addEventListener('click', recoverBoat, { signal })
  signal.addEventListener('abort', () => {
    clear()
    clearTimeout(timer)
    host.classList.remove('touch')
    hint.hidden = recenter.hidden = recover.hidden = true
  }, { once: true })

  canvas.tabIndex = 0
  canvas.focus({ preventScroll: true })
  window.addEventListener('keydown', event => {
    if (locked) return
    if ((event.code === 'Space' || event.code === 'Enter') && event.target instanceof HTMLElement &&
        (event.target === boost || event.target === brake)) {
      event.preventDefault()
      if (!event.repeat && !reset) {
        held.add(event.target.id + event.code)
        event.target.classList.add('dragging')
      }
      return
    }
    if (!keys.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    if (event.repeat || document.hidden || reset) return
    // A departure key returns focus to the helm. Otherwise Space can
    // activate the dock button again while the visitor tries to brake.
    if (event.target === dockAction || event.target===document.body ||
        event.target===find('harbour-signal')) canvas.focus({ preventScroll: true })
    if (event.code === 'KeyR') respawn()
    else if (event.code === 'KeyC') centerView()
    else {
      held.add(event.code)
      hint.hidden = true
    }
  }, { signal })
  window.addEventListener('keyup', event => {
    held.delete(event.code)
    for (const button of [boost, brake]) {
      if (held.delete(button.id + event.code) && !down.has(button)) button.classList.remove('dragging')
    }
  }, { signal })
  window.addEventListener('blur', clear, { signal })
  window.addEventListener('orientationchange', clear, { signal })
  matchMedia('(orientation: portrait)').addEventListener('change', clear, { signal })
  document.addEventListener('visibilitychange', clear, { signal })

  function span() {
    return Math.max(12, Math.hypot(view[0].x - view[1].x, view[0].y - view[1].y))
  }
  function start(event: PointerEvent) {
    const target = event.currentTarget as HTMLElement
    if (locked || reset || event.button !== 0 || document.hidden || active.has(event.pointerId)) return
    if (target === canvas ? view.length >= 2 : down.has(target)) return
    event.preventDefault()
    canvas.focus({ preventScroll: true })
    target.setPointerCapture(event.pointerId)
    const point = { id: event.pointerId, target, x: event.clientX, y: event.clientY }
    active.set(point.id, point)
    target.classList.add('dragging')
    if (target === canvas) view.push(point)
    else down.add(target)
    if (target === pad) {
      const rect = pad.getBoundingClientRect()
      radius = ring.offsetWidth * .34
      // Keep the ring clear of the screen edge. Input still starts at the exact contact.
      const offsetX = Math.max(-14, Math.min(22, point.x - rect.left - rect.width / 2))
      const offsetY = Math.max(-32, Math.min(14, point.y - rect.top - rect.height / 2))
      ring.style.transform = 'translate(' + offsetX + 'px,' + offsetY + 'px)'
    }
  }
  function move(event: PointerEvent) {
    const point = active.get(event.pointerId)
    if (!point) return
    const dx = event.clientX - point.x, dy = event.clientY - point.y
    if (point.target === pad) {
      setStick(stick, dx / radius, dy / radius)
      const scale = radius / Math.max(radius, Math.hypot(dx, dy))
      knob.style.transform = 'translate(' + dx * scale + 'px,' + dy * scale + 'px)'
      if (!hint.hidden && (stick.steer || stick.throttle)) hint.hidden = true
    } else if (point.target === canvas && (dx || dy)) {
      if (!hint.hidden) hint.hidden = true
      const before = view.length === 2 ? span() : 0
      point.x = event.clientX
      point.y = event.clientY
      if (before) camera.scaleZoom(before / span())
      else camera.orbit(dx, dy)
      if (recenter.hidden) recenter.hidden = false
    }
  }
  for (const target of [canvas, pad, boost, brake]) {
    target.addEventListener('pointerdown', start, { signal })
    target.addEventListener('pointermove', move, { signal })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      target.addEventListener(type, e => finish(e.pointerId), { signal })
    }
    target.addEventListener('contextmenu', e => e.preventDefault(), { signal })
  }
  canvas.addEventListener('wheel', event => {
    if (locked || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    camera.zoom(event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1))
    hint.hidden = true
    recenter.hidden = false
  }, { signal, passive: false })

  return {
    lock(value: boolean) {
      clear()
      hint.hidden = true
      locked = value
    },
    takeReset() {
      const pending = reset
      reset = false
      return pending
    },
    read(): Controls {
      const forward = held.has('KeyW') || held.has('ArrowUp')
      const reverse = held.has('KeyS') || held.has('ArrowDown')
      const left = held.has('KeyA') || held.has('ArrowLeft')
      const right = held.has('KeyD') || held.has('ArrowRight')
      input.throttle = forward || reverse ? Number(forward) - Number(reverse) : stick.throttle
      input.steer = left || right ? Number(right) - Number(left) : stick.steer
      input.boost = held.has('ShiftLeft') || held.has('ShiftRight') || down.has(boost) || held.has('boostSpace') || held.has('boostEnter')
      input.brake = held.has('Space') || down.has(brake) || held.has('brakeSpace') || held.has('brakeEnter')
      return input
    },
  }
}
