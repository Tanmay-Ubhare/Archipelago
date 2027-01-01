import { projectLink, projectSlug, type DockNavigation, type NavigationState, type VoyageRoute } from './navigation'
import type { mountSea } from '../sea/renderer'

const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const sea = find<HTMLDialogElement>('sea')
const status = sea.querySelector<HTMLElement>('.sea-message [role="status"]')!
const reader = find<HTMLDialogElement>('dock-reader')
const retry = find<HTMLButtonElement>('retry')
const studies = [...document.querySelectorAll<HTMLDialogElement>('dialog.study')]
const studyBySlug = new Map(studies.map(dialog => [projectSlug('#' + dialog.id)!, dialog]))
const entryButtons = [find<HTMLButtonElement>('explore'), find<HTMLButtonElement>('portfolio-explore')]
const visit = String(Math.random())
const siteTitle = document.title
let attempt: AbortController | undefined
let session: ReturnType<typeof mountSea> | undefined
let suspendedRoute: VoyageRoute = {}
let suspended = false
let currentStudy: HTMLDialogElement | undefined
let storyOrigin: { link: HTMLAnchorElement; scroll: number } | undefined
let voyageOrigin: HTMLElement = entryButtons[0]
let changingHistory = false

function state(): NavigationState | undefined {
  return history.state?.visit === visit ? history.state : undefined
}

function write(hash: string, entry: Omit<NavigationState, 'visit'>, replace = false) {
  if (replace) history.replaceState({ ...entry, visit }, '', hash)
  else history.pushState({ ...entry, visit }, '', hash)
  sync()
}

function goBack(depth = 1) {
  if (changingHistory) return
  changingHistory = true
  history.go(-depth)
}

function reportMode() {
  let mode = 'portfolio'
  if (currentStudy) mode = 'case-study'
  else if (sea.open) {
    if (sea.dataset.scene !== 'live') mode = sea.dataset.scene ?? 'loading'
    else if (sea.dataset.chart) mode = sea.dataset.chart
    else if (sea.dataset.mode === 'reading') mode = reader.classList.contains('showcase') ? 'showcase' :
      reader.classList.contains('contact') ? 'contact' :
      reader.classList.contains('skills-reader')
        ? reader.querySelector<HTMLElement>('[data-page]:not([hidden])')?.dataset.page ?? 'skills'
        : 'dock-reader'
    else if (sea.dataset.mode === 'docking' || sea.dataset.mode === 'undocking') mode = sea.dataset.mode
    else mode = 'exploration'
  }
  document.body.dataset.appMode = mode
}

const dock: DockNavigation = {
  chart(open) {
    if (changingHistory || currentStudy || !sea.open) return
    if (open && document.body.dataset.appMode === 'exploration') write('#boat', { voyage: { chart: true } })
    else if (!open && state()?.voyage?.chart) goBack()
  },
  enter(id) {
    if (!changingHistory && sea.open && !state()?.voyage?.dock && !state()?.voyage?.chart && !currentStudy) write('#boat', { voyage: { dock: id } })
  },
  exit() {
    if (state()?.voyage?.dock && !currentStudy) goBack()
  },
  unavailable() {
    if (state()?.voyage?.dock && !currentStudy) goBack()
  },
}

function dispose() {
  attempt?.abort()
  attempt = undefined
  session = undefined
}

async function start() {
  if (attempt) return
  const controller = new AbortController()
  attempt = controller
  const { signal } = controller
  retry.hidden = true
  sea.dataset.scene = 'loading'
  status.textContent = 'Loading the harbour…'
  reportMode()

  function failed() {
    if (signal.aborted) return
    dispose()
    sea.dataset.scene = 'unavailable'
    status.textContent = 'The 3D harbour couldn’t open. Try again or read Quick Portfolio.'
    retry.hidden = false
    if (sea.open && !currentStudy) retry.focus()
    reportMode()
  }

  try {
    const { mountSea: mount } = await import('../sea/renderer')
    if (signal.aborted) return
    session = mount(sea, signal, failed, () => {
      sea.dataset.scene = 'live'
      status.textContent = ''
      reportMode()
    }, dock, reportMode)
    if (signal.aborted) session = undefined
    else sync()
  } catch {
    failed()
  }
}

function applyVoyage(route: VoyageRoute | undefined, reading: boolean) {
  const wasOpen = sea.open
  if (route) {
    suspendedRoute = route
    if (!wasOpen) sea.showModal()
    if (session) session.present(route.dock, true, !reading, route.chart)
    else if (sea.dataset.scene !== 'unavailable') void start()
  } else {
    session?.present(suspendedRoute.dock, false, false)
    if (!session && attempt) dispose()
    if (wasOpen) {
      sea.close()
      voyageOrigin.focus({ preventScroll: true })
    }
  }
  for (const button of entryButtons) {
    const label = session ? 'Resume voyage' : 'Explore by boat'
    if (button.firstChild?.textContent?.trim() !== label) button.firstChild!.textContent = label + ' '
  }
}

function sync() {
  if (suspended) return
  const entry = state()
  const hash = location.hash
  const slug = projectSlug(hash)
  const next = slug ? studyBySlug.get(slug) : undefined
  const previous = currentStudy
  if (previous && next !== previous) previous.close()
  currentStudy = next
  applyVoyage(hash === '#boat' || next ? entry?.voyage : undefined, !!next)
  if (next && next !== previous) {
    next.showModal()
    next.scrollTop = 0
    next.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  } else if (!next && previous) {
    const origin = storyOrigin
    requestAnimationFrame(() => {
      if (currentStudy) return
      if (origin?.link.getClientRects().length && sea.open === sea.contains(origin.link)) {
        origin.link.focus({ preventScroll: true })
        if (!sea.open) window.scrollTo(0, origin.scroll)
      } else if (!sea.open) find('projects')?.focus()
    })
  }
  const unavailable = find('project-unavailable')
  const unknown = hash.startsWith('#/projects/') && !next
  if (unknown && unavailable.hidden) {
    unavailable.hidden = false
    find('projects')?.focus()
  } else unavailable.hidden = !unknown
  document.title = next ? next.querySelector('h2')!.textContent + ' · ' + siteTitle : siteTitle
  reportMode()
}

function primaryClick(event: MouseEvent) {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
}

document.addEventListener('click', event => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-study], #sea a[href="#portfolio"]')
  if (!link || !primaryClick(event)) return
  event.preventDefault()
  if (changingHistory) return
  if (link.hash === '#portfolio') {
    write('#portfolio', { resume: true })
    find('portfolio').focus()
    return
  }
  if (link.hash === location.hash) return
  if (!currentStudy) {
    link.focus({ preventScroll: true })
    storyOrigin = { link, scroll: window.scrollY }
  }
  const entry = state()
  const depth = currentStudy ? entry?.studyDepth ?? 0 : 0
  write(link.hash, { voyage: entry?.voyage, studyDepth: !currentStudy || depth ? depth + 1 : 0 })
})

for (const dialog of studies) {
  function dismiss(event: Event) {
    event.preventDefault()
    const depth = state()?.studyDepth
    if (depth) goBack(depth)
    else {
      write('#projects', {}, true)
      find('projects')?.focus()
    }
  }
  dialog.querySelector('[data-dismiss]')!.addEventListener('click', dismiss)
  dialog.addEventListener('cancel', dismiss)
  dialog.addEventListener('keydown', event => event.stopPropagation())
  const range = dialog.querySelector<HTMLInputElement>('input[type=range]')
  range?.addEventListener('input', () => range.parentElement!.style.setProperty('--split', range.value + '%'))

  let feedback: number | undefined
  dialog.querySelector('[data-copy]')!.addEventListener('click', async () => {
    const url = projectLink(location.href, projectSlug('#' + dialog.id)!)
    const field = dialog.querySelector('input[readonly]') as HTMLInputElement
    const label = field.parentElement!
    const message = dialog.querySelector('[data-copy-status]')!
    clearTimeout(feedback)
    try {
      await navigator.clipboard.writeText(url)
      label.hidden = true
      message.textContent = 'Project link copied.'
      feedback = window.setTimeout(() => { message.textContent = '' }, 3000)
    } catch {
      message.textContent = 'Copy the selected link to share this project.'
      label.hidden = false
      field.value = url
      field.select()
    }
  })
}

for (const button of entryButtons) {
  button.hidden = false
  button.addEventListener('click', () => {
    if (changingHistory || sea.open) return
    voyageOrigin = button
    if (state()?.resume && (session || sea.dataset.scene === 'unavailable')) {
      goBack()
    } else {
      const priorDock = session ? suspendedRoute.dock : undefined
      if (priorDock) {
        history.pushState({ visit, voyage: {} }, '', '#boat')
        write('#boat', { voyage: { dock: priorDock } })
      } else write('#boat', { voyage: {} })
    }
  })
}
document.getElementById('menu-return')?.addEventListener('click', () => goBack())
sea.addEventListener('cancel', event => {
  event.preventDefault()
  goBack()
})
retry.addEventListener('click', () => void start())
function hideBrokenMedia(image: HTMLImageElement) {
  if (!image.matches('.study img, .project-thumb')) return
  const comparison = image.closest<HTMLElement>('.comparison')
  if (comparison) comparison.hidden = true
  else image.hidden = true
}
document.addEventListener('error', event => {
  if (event.target instanceof HTMLImageElement) hideBrokenMedia(event.target)
}, true)
for (const image of document.images) {
  if (image.complete && !image.naturalWidth) hideBrokenMedia(image)
}
window.addEventListener('popstate', () => {
  changingHistory = false
  sync()
})
window.addEventListener('hashchange', sync)
window.addEventListener('pagehide', event => {
  suspended = true
  if (event.persisted) session?.present(suspendedRoute.dock, sea.open, false)
  else dispose()
})
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    suspended = false
    sync()
  }
})

if (location.hash === '#boat') history.replaceState(null, '', location.pathname + location.search)
sync()
