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
  message.textContent = 'Loading the harbour…'

  function failed() {
    if (signal.aborted) return
    controller.abort()
    message.textContent = 'The 3D harbour couldn’t open. Try again or use Quick Portfolio.'
    retry.hidden = false
    retry.focus()
  }

  try {
    const { mountSea } = await import('./sea/renderer')
    if (signal.aborted) return
    mountSea(sea, signal, failed)
    if (!signal.aborted) message.textContent = ''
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

function syncHistory() {
  if (location.hash === '#boat' && history.state?.boat) {
    if (!sea.open) void start()
  } else {
    closeSea()
  }
}

// A reload must land on the reading page without a stale active-mode entry.
if (location.hash === '#boat') {
  history.replaceState(null, '', location.pathname + location.search)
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
