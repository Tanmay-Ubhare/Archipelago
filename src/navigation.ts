export type VoyageRoute = { dock?: string; chart?: boolean }

export type NavigationState = {
  visit: string
  voyage?: VoyageRoute
  studyDepth?: number
  resume?: boolean
}

export function projectSlug(hash: string) {
  return /^#\/projects\/([a-z0-9-]+)$/.exec(hash)?.[1]
}

export function projectLink(page: string, slug: string) {
  const url = new URL(page)
  url.pathname = '/sea/'
  url.search = ''
  url.hash = '/projects/' + slug
  return url.href
}

export type DockNavigation = {
  chart: (open: boolean) => void
  enter: (id: string) => void
  exit: () => void
  unavailable: () => void
}
