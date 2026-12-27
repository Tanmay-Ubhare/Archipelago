const explore = document.querySelector<HTMLButtonElement>('#explore')!
const sea = document.querySelector<HTMLDialogElement>('#sea')!
const message = sea.querySelector<HTMLElement>('[role="status"]')!
const retry = sea.querySelector<HTMLButtonElement>('#retry')!
const back = sea.querySelector<HTMLButtonElement>('#return')!
const portfolio = sea.querySelector<HTMLAnchorElement>('a')!
let attempt: AbortController | undefined

async function start() {
  attempt?.abort()
  const controller = new AbortController()
  attempt = controller
  const { signal } = controller
  if (!sea.open) sea.showModal()
  back.focus()
  retry.hidden = true
  sea.dataset.scene = 'loading'
  message.textContent = 'Loading the harbour…'

  function failed() {
    if (signal.aborted) return
    controller.abort()
    sea.dataset.scene = 'unavailable'
    message.textContent = 'The 3D harbour couldn’t open. Try again or use Quick Portfolio.'
    retry.hidden = false
    retry.focus()
  }

  try {
    const { mountSea } = await import('./sea/renderer')
    if (signal.aborted) return
    mountSea(sea, signal, failed, () => {
      sea.dataset.scene = 'live'
      message.textContent = ''
    })
  } catch {
    failed()
  }
}

function closeSea() {
  attempt?.abort()
  attempt = undefined
  if (sea.open) {
    sea.close()
    explore.focus({ preventScroll: true })
  }
}

const studies = [...document.querySelectorAll<HTMLDialogElement>('dialog.study')]
let studyOrigin: { link: HTMLAnchorElement; scroll: number } | undefined
function syncHistory() {
  const current = studies.find(dialog => '#' + dialog.id === location.hash)
  for (const dialog of studies) {
    if (dialog.open && dialog !== current) {
      dialog.close()
      // Hash navigation can focus the section after the native dialog restores focus.
      const previous = studyOrigin
      if (previous && !current) requestAnimationFrame(() => {
        if (dialog.open || !previous.link.getClientRects().length) return
        previous.link.focus({ preventScroll: true })
        if (!sea.open) window.scrollTo(0, previous.scroll)
      })
    }
  }
  if (current) {
    if (!current.open) {
      current.showModal()
      current.scrollTop = 0
    }
    return
  }
  if (location.hash === '#boat' && history.state?.boat) {
    if (!sea.open) void start()
  } else {
    closeSea()
  }
}

// A reload must land on the reading page without a stale active-mode entry.
if (location.hash.startsWith('#/projects/')) {
  const known = studies.some(dialog => '#' + dialog.id === location.hash)
  history.replaceState(null, '', known ? location.hash : '#projects')
  if (!known) document.getElementById('projects')?.scrollIntoView()
  syncHistory()
} else if (location.hash === '#boat') {
  history.replaceState(null, '', location.pathname + location.search)
}

for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-study]')) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    link.focus({ preventScroll: true })
    studyOrigin = { link, scroll: window.scrollY }
    history.pushState({ ...history.state, study: true }, '', link.hash)
    syncHistory()
  })
}

for (const dialog of studies) {
  function dismiss(event: Event) {
    event.preventDefault()
    if (history.state?.study) history.back()
    else {
      history.replaceState(null, '', '#projects')
      syncHistory()
      document.getElementById('projects')?.focus()
    }
  }
  dialog.querySelector('[data-dismiss]')!.addEventListener('click', dismiss)
  dialog.addEventListener('cancel', dismiss)
  // The dock beneath this dialog has its own window-level Escape shortcut.
  dialog.addEventListener('keydown', event => event.stopPropagation())
  const range = dialog.querySelector<HTMLInputElement>('input[type=range]')
  range?.addEventListener('input', () => {
    range.parentElement!.style.setProperty('--split', range.value + '%')
  })
}

explore.addEventListener('click', () => {
  history.pushState({ boat: true }, '', '#boat')
  void start()
})
back.addEventListener('click', () => history.back())
sea.addEventListener('cancel', event => {
  event.preventDefault()
  history.back()
})
portfolio.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  closeSea()
  location.replace(portfolio.hash)
})
retry.addEventListener('click', start)
window.addEventListener('popstate', syncHistory)
window.addEventListener('pagehide', closeSea)
window.addEventListener('pageshow', event => {
  if (event.persisted) syncHistory()
})
explore.hidden = false
