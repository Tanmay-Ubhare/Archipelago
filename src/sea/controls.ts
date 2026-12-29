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

type Contact = { id: number; type: string; startX: number; startY: number; x: number; y: number }

export function bindControls(canvas: HTMLCanvasElement, camera: FollowCamera, signal: AbortSignal) {
  const host = canvas.parentElement!
  const held = new Set<string>()
  const touches: Contact[] = []
  let mouse: Contact | undefined
  const stick = { steer: 0, throttle: 0 }
  const input: Controls = { ...stick, boost: false, brake: false }
  const dragRadius = 68
  let touchBoost = false
  let reset = false
  let locked = false

  function finish(id: number) {
    if (mouse?.id === id) {
      mouse = undefined
      canvas.classList.remove('dragging')
    } else {
      const i = touches.findIndex(p => p.id === id)
      if (i !== -1) touches.splice(i, 1)
      if (!touches.length) {
        stick.steer = stick.throttle = 0
        touchBoost = false
        canvas.classList.remove('dragging')
      } else if (touches.length === 1) {
        // Re-anchor remaining finger so releasing a pinch doesn't jump steering.
        touches[0].startX = touches[0].x
        touches[0].startY = touches[0].y
        stick.steer = stick.throttle = 0
        touchBoost = false
      }
    }
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }

  function clear() {
    held.clear()
    reset = false
    if (mouse) finish(mouse.id)
    while (touches.length) finish(touches[0].id)
    stick.steer = stick.throttle = 0
    touchBoost = false
  }

  function respawn() {
    clear()
    reset = true
  }

  function centerView() {
    if (mouse) finish(mouse.id)
    while (touches.length) finish(touches[0].id)
    camera.recenter()
    canvas.focus({ preventScroll: true })
  }

  const coarse = matchMedia('(any-pointer: coarse)')
  function enableTouch() {
    if (host.classList.contains('touch')) return
    host.classList.add('touch')
    camera.resize(host.clientWidth, host.clientHeight, true)
  }
  if (coarse.matches || navigator.maxTouchPoints) enableTouch()
  coarse.addEventListener('change', e => { if (e.matches) enableTouch() }, { signal })
  host.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') enableTouch()
  }, { signal, capture: true })

  signal.addEventListener('abort', () => {
    clear()
    host.classList.remove('touch')
  }, { once: true })

  canvas.tabIndex = 0
  canvas.focus({ preventScroll: true })
  window.addEventListener('keydown', event => {
    if (locked) return
    if (!keys.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    if (event.repeat || document.hidden || reset) return
    if (event.target === document.body) canvas.focus({ preventScroll: true })
    if (event.code === 'KeyR') respawn()
    else if (event.code === 'KeyC') centerView()
    else held.add(event.code)
  }, { signal })
  window.addEventListener('keyup', event => {
    held.delete(event.code)
  }, { signal })
  window.addEventListener('blur', clear, { signal })
  window.addEventListener('orientationchange', clear, { signal })
  matchMedia('(orientation: portrait)').addEventListener('change', clear, { signal })
  document.addEventListener('visibilitychange', clear, { signal })

  function span() {
    return Math.max(12, Math.hypot(touches[0].x - touches[1].x, touches[0].y - touches[1].y))
  }

  canvas.addEventListener('pointerdown', event => {
    if (locked || reset || event.button !== 0 || document.hidden) return
    event.preventDefault()
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(event.pointerId)
    const point: Contact = {
      id: event.pointerId,
      type: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
    }
    if (event.pointerType === 'touch') {
      if (touches.length >= 2 || touches.some(t => t.id === event.pointerId)) return
      touches.push(point)
      if (touches.length === 2) {
        stick.steer = stick.throttle = 0
        touchBoost = false
      }
    } else {
      if (mouse) return
      mouse = point
    }
    canvas.classList.add('dragging')
  }, { signal })

  canvas.addEventListener('pointermove', event => {
    if (mouse?.id === event.pointerId) {
      const dx = event.clientX - mouse.x, dy = event.clientY - mouse.y
      if (dx || dy) {
        mouse.x = event.clientX
        mouse.y = event.clientY
        camera.orbit(dx, dy)
      }
      return
    }
    const index = touches.findIndex(t => t.id === event.pointerId)
    if (index === -1) return
    const point = touches[index]
    if (touches.length === 2) {
      const before = span()
      const prevX = (touches[0].x + touches[1].x) * .5
      const prevY = (touches[0].y + touches[1].y) * .5
      point.x = event.clientX
      point.y = event.clientY
      camera.scaleZoom(before / span())
      const nextX = (touches[0].x + touches[1].x) * .5
      const nextY = (touches[0].y + touches[1].y) * .5
      camera.orbit(nextX - prevX, nextY - prevY)
    } else {
      point.x = event.clientX
      point.y = event.clientY
      const dx = point.x - point.startX
      const dy = point.y - point.startY
      setStick(stick, dx / dragRadius, dy / dragRadius)
      touchBoost = -dy > dragRadius * 1.35
    }
  }, { signal })

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(type, e => finish(e.pointerId), { signal })
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal })
  canvas.addEventListener('wheel', event => {
    if (locked || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    camera.zoom(event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1))
  }, { signal, passive: false })

  return {
    lock(value: boolean) {
      clear()
      locked = value
    },
    takeReset() {
      const pending = reset
      reset = false
      return pending
    },
    respawn,
    centerView,
    read(): Controls {
      const forward = held.has('KeyW') || held.has('ArrowUp')
      const reverse = held.has('KeyS') || held.has('ArrowDown')
      const left = held.has('KeyA') || held.has('ArrowLeft')
      const right = held.has('KeyD') || held.has('ArrowRight')
      input.throttle = forward || reverse ? Number(forward) - Number(reverse) : stick.throttle
      input.steer = left || right ? Number(right) - Number(left) : stick.steer
      input.boost = held.has('ShiftLeft') || held.has('ShiftRight') || touchBoost
      input.brake = held.has('Space')
      return input
    },
  }
}
