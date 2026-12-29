import type { DockNavigation } from '../navigation'
import type { DockZones, Destination } from './world'
import type { Voyage } from './simulation'
import type { Docking, Mode } from './docking'

export function bindDockUI(canvas: HTMLCanvasElement, voyage: Voyage, zones: DockZones,
    docking: Docking, lock: (value: boolean) => void, signal: AbortSignal, navigation: DockNavigation) {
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
  let requested: string | undefined
  let visible = true
  let timer = 0

  function offer(next?: Destination) {
    if (next === offered) return
    offered = next
    if (!next && document.activeElement === prompt) canvas.focus({ preventScroll: true })
    prompt.hidden = !next
    if (next) {
      prompt.querySelector('span')!.textContent = next.contentId === 'projects' ? 'View Projects' :
        next.contentId === 'contact' ? 'Contact Tanmay' : next.contentId === 'skills' ? 'Browse Skills' :
        next.contentId === 'experience' ? 'View Experience' :
        next.contentId === 'open-source' ? 'View Contributions' : 'Explore ' + next.name
    }
  }

  function enter(destination: Destination) {
    const page = pages.find(p => p.dataset.page === destination.contentId)
    if (!page || !docking.begin(destination, voyage.pose, voyage.speed)) return false
    restore = document.activeElement === prompt ? prompt : canvas
    find('dock-name').textContent = destination.name
    title.textContent = page.dataset.title!
    const showcase = page.dataset.page === 'projects' && !!page.querySelector('[data-project]')
    reader.classList.toggle('showcase',showcase)
    const contact = destination.contentId === 'contact'
    reader.classList.toggle('contact',contact)
    const exhibit = ['skills','experience','open-source'].includes(destination.contentId)
    reader.classList.toggle('skills-reader',exhibit)
    close.firstChild!.textContent = showcase || contact || exhibit ? 'Exit ' : 'Close '
    for (const item of pages) item.hidden = item !== page
    return true
  }

  function interact() {
    if (!visible || requested || mode !== 'exploring' || !offered || offered !== zones.current) return
    if (Math.abs(voyage.speed) > 5.8) {
      clearTimeout(timer)
      status.textContent = 'Slow down before docking.'
      timer = window.setTimeout(() => { status.textContent = '' }, 3500)
      return
    }
    navigation.enter(offered.id)
  }

  function showReader() {
    const open = visible && mode === 'reading'
    if (open === reader.open) return
    if (open) {
      reader.showModal()
      title.focus({ preventScroll: true })
    } else reader.close()
  }

  function sync() {
    if (requested && docking.mode === 'exploring') {
      const destination = zones.current
      if (destination?.id !== requested || !enter(destination)) {
        requested = undefined
        navigation.unavailable()
      }
    }
    if (mode !== docking.mode) {
      mode = docking.mode
      host.dataset.mode = mode
      lock(!visible || mode !== 'exploring')
      clearTimeout(timer)
      status.textContent = ''
      cancel.hidden = mode !== 'docking'
      if (mode === 'docking') {
        for(const page of pages) page.inert=page.dataset.page!=='about'
        offer()
        canvas.focus({ preventScroll: true })
        status.textContent = 'Approaching ' + docking.destination!.name
      } else if (mode === 'reading') {
        reader.scrollTop = 0
        showReader()
      } else if (mode === 'undocking') {
        showReader()
        if (visible) canvas.focus({ preventScroll: true })
        if (docking.blocked && requested) {
          requested = undefined
          navigation.unavailable()
        }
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

  prompt.addEventListener('click', interact, { signal })
  cancel.addEventListener('click', navigation.exit, { signal })
  const close = find('dock-close')
  const portfolio = reader.querySelector<HTMLAnchorElement>('.dock-quick')!
  close.addEventListener('click', navigation.exit, { signal })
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
    navigation.exit()
  }, { signal })
  window.addEventListener('keydown', event => {
    if (!visible || document.querySelector('.study[open]')) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Escape' && mode !== 'exploring') {
      event.preventDefault()
      if (!event.repeat) navigation.exit()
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
    interact()
  }, { signal })
  signal.addEventListener('abort', () => {
    clearTimeout(timer)
    if (reader.open) reader.close()
    prompt.hidden = cancel.hidden = true
    status.textContent = ''
    reader.classList.remove('contact','connected','skills-reader','skills-ready','career-ready','contribution-ready')
    delete host.dataset.mode
  }, { once: true })
  host.dataset.mode = mode
  sync()
  return {
    sync,
    setRoute(id: string | undefined, show: boolean) {
      const wasVisible = visible
      visible = show
      requested = id
      if (!id && docking.destination) docking.leave()
      sync()
      showReader()
      if (wasVisible !== visible) {
        lock(!visible || mode !== 'exploring')
        if (visible && mode === 'exploring') canvas.focus({ preventScroll: true })
      }
    },
  }
}
