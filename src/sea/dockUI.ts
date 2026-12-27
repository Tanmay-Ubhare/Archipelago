import type { DockZones, Destination } from './world'
import type { Voyage } from './simulation'
import type { Docking, Mode } from './docking'

export function bindDockUI(canvas: HTMLCanvasElement, voyage: Voyage, zones: DockZones,
    docking: Docking, lock: (value: boolean) => void, signal: AbortSignal) {
  const host = canvas.parentElement!
  const find = (id: string) => host.querySelector<HTMLElement>('#' + id)!
  const reader = find('dock-reader') as HTMLDialogElement
  const prompt = find('dock-action')
  const cancel = find('dock-cancel')
  const status = find('dock-status')
  const title = find('dock-title')
  const pages = [...reader.querySelectorAll<HTMLElement>('[data-page]')]
  let offered: Destination | undefined
  let mode: Mode = 'exploring'
  let restore: HTMLElement = canvas
  let exiting = false
  let quick = false
  let timer = 0

  function offer(next?: Destination) {
    if (next === offered) return
    offered = next
    if (!next && document.activeElement === prompt) canvas.focus({ preventScroll: true })
    prompt.hidden = !next
    if (next) {
      prompt.querySelector('span')!.textContent = next.contentId === 'projects' ? 'View Projects' : 'Explore ' + next.name
    }
  }

  function enter(push = true) {
    if (mode !== 'exploring' || !offered || offered !== zones.current || exiting) return
    const page = pages.find(p => p.dataset.page === offered!.contentId)
    if (!page || !docking.begin(offered, voyage.pose, voyage.speed)) return
    restore = document.activeElement === prompt ? prompt : canvas
    if (push) history.pushState({ boat: true, dock: offered.id }, '', '#boat')
    find('dock-name').textContent = offered.name
    title.textContent = page.dataset.title!
    const showcase = page.dataset.page === 'projects' && !!page.querySelector('[data-project]')
    reader.classList.toggle('showcase',showcase)
    close.firstChild!.textContent = showcase ? 'Exit ' : 'Close '
    for (const item of pages) item.hidden = item !== page
    sync()
  }

  function exit() {
    if (exiting || mode === 'exploring') return
    exiting = true
    if (history.state?.dock) history.back()
    else leave()
  }

  function leave() {
    exiting = false
    docking.leave()
    sync()
    if (quick) {
      quick = false
      host.querySelector<HTMLAnchorElement>('.sea-actions a')!.click()
    }
  }

  function sync() {
    if (mode !== docking.mode) {
      mode = docking.mode
      host.dataset.mode = mode
      lock(mode !== 'exploring')
      clearTimeout(timer)
      status.textContent = ''
      cancel.hidden = mode !== 'docking'
      if (mode === 'docking') {
        offer()
        canvas.focus({ preventScroll: true })
        status.textContent = 'Approaching ' + docking.destination!.name
      } else if (mode === 'reading') {
        reader.showModal()
        reader.scrollTop = 0
        title.focus({ preventScroll: true })
      } else if (mode === 'undocking') {
        if (reader.open) reader.close()
        canvas.focus({ preventScroll: true })
        if (docking.blocked) exit()
      } else {
        offer(zones.current)
        if (docking.blocked) {
          status.textContent = 'Approach blocked. Move into open water and try again.'
          timer = window.setTimeout(() => { status.textContent = '' }, 3500)
        }
        const target = restore === prompt && !prompt.hidden ? prompt : canvas
        target.focus({ preventScroll: true })
      }
    }
    if (mode === 'exploring') offer(zones.current)
  }

  prompt.addEventListener('click', () => enter(), { signal })
  cancel.addEventListener('click', exit, { signal })
  const close = find('dock-close')
  const portfolio = reader.querySelector<HTMLAnchorElement>('.dock-quick')!
  close.addEventListener('click', exit, { signal })
  reader.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return
    if (event.target === title || event.target === (event.shiftKey ? close : portfolio)) {
      event.preventDefault()
      const target = event.shiftKey ? portfolio : close
      target.focus()
    }
  }, { signal })
  reader.addEventListener('cancel', event => {
    event.preventDefault()
    event.stopPropagation()
    exit()
  }, { signal })
  portfolio.addEventListener('click', event => {
    event.preventDefault()
    quick = true
    exit()
  }, { signal })
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape' && mode !== 'exploring') {
      event.preventDefault()
      if (!event.repeat) exit()
      return
    }
    if (event.code !== 'KeyE' && event.key !== 'Enter') return
    if (event.repeat && mode !== 'reading') {
      event.preventDefault()
      return
    }
    if (mode !== 'exploring' || !offered || event.repeat || document.hidden) return
    if (event.target !== canvas && event.target !== prompt) return
    event.preventDefault()
    enter()
  }, { signal })
  window.addEventListener('popstate', () => {
    if (history.state?.dock) {
      if (mode === 'reading' && history.state.dock === docking.destination?.id) return
      if (history.state.dock === offered?.id) enter(false)
      else history.replaceState({ boat: true }, '', '#boat')
    } else if (mode !== 'exploring' || exiting) leave()
  }, { signal })
  signal.addEventListener('abort', () => {
    clearTimeout(timer)
    if (reader.open) reader.close()
    prompt.hidden = cancel.hidden = true
    status.textContent = ''
    delete host.dataset.mode
  }, { once: true })
  host.dataset.mode = mode
  sync()
  return sync
}
