type Entry = {
  slug: string
  visibility: 'draft' | 'published'
}

export type Profile = Entry & {
  type: 'profile'
  name: string
}

export type PublicLink = Entry & {
  type: 'link'
  title: string
  url?: string
}

type Exhibit = Entry & {
  title: string
  summary: string
  role: string
  problem: string
  decisions: readonly string[]
  outcome: string
  verifiedTools: readonly string[]
  media?: readonly { src: string; alt: string }[]
  links?: readonly PublicLink[]
}

export type Project = Exhibit & {
  type: 'project'
  status: 'prototype' | 'in-progress' | 'live' | 'archived'
}

export type Contribution = Exhibit & {
  type: 'contribution'
  status: 'open' | 'merged' | 'closed'
}

export type Role = Entry & {
  type: 'role'
  title: string
  organization: string
  dates: string
  responsibilities: readonly [string, string, string?]
}

export type SkillGroup = Entry & {
  type: 'skill-group'
  title: string
  verifiedTools: readonly string[]
}

export type ContentRecord = Profile | PublicLink | Project | Contribution | Role | SkillGroup
type ApprovedRecord = ContentRecord & {
  visibility: 'published'
  links?: readonly (PublicLink & { visibility: 'published' })[]
}

// Only approved copy belongs in this module. Keep leads and evidence in docs.
const approved = [
  { type: 'profile', slug: 'tanmay-ubhare', visibility: 'published', name: 'Tanmay Ubhare' },
  {
    type: 'link', slug: 'github', visibility: 'published',
    title: 'GitHub', url: 'https://github.com/Tanmay-Ubhare',
  },
  {
    type: 'link', slug: 'linkedin', visibility: 'published',
    title: 'LinkedIn', url: 'https://www.linkedin.com/in/tanmay-ubhare/',
  },
] satisfies ApprovedRecord[]

export function publishContent(records: readonly ContentRecord[]) {
  const slugs = new Set<string>()
  function identify({ slug, visibility }: Entry) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`Invalid slug: ${slug}`)
    if (slugs.has(slug)) throw new Error(`Duplicate slug: ${slug}`)
    slugs.add(slug)
    return visibility === 'published'
  }

  function link({ slug, title, url }: PublicLink) {
    if (!url?.trim()) return []
    const target = new URL(url)
    if (target.protocol !== 'https:' || target.username || target.password) {
      throw new Error(`Invalid public URL: ${slug}`)
    }
    return [{ slug, title, url: target.href }]
  }

  const published = records.filter(identify)
  const profiles = published.filter(item => item.type === 'profile')
  if (profiles.length !== 1) throw new Error('Expected one published profile')
  const { slug, name } = profiles[0]

  function exhibit(item: Exhibit) {
    const { slug, title, summary, role, problem, decisions, outcome, verifiedTools } = item
    const media = item.media?.map(({ src, alt }) => {
      if (!src.trim() || !alt.trim()) throw new Error(`Missing media source or alt text: ${slug}`)
      return { src, alt }
    })
    return {
      slug, title, summary, role, problem, decisions, outcome, verifiedTools,
      media, links: item.links?.filter(identify).flatMap(link),
    }
  }

  return {
    profile: { slug, name },
    links: published.filter(item => item.type === 'link').flatMap(link),
    projects: published.filter(item => item.type === 'project').map(item =>
      ({ type: item.type, status: item.status, ...exhibit(item) })),
    contributions: published.filter(item => item.type === 'contribution').map(item =>
      ({ type: item.type, status: item.status, ...exhibit(item) })),
    roles: published.filter(item => item.type === 'role').map(
      ({ slug, title, organization, dates, responsibilities }) =>
        ({ slug, title, organization, dates, responsibilities }),
    ),
    skillGroups: published.filter(item => item.type === 'skill-group').map(
      ({ slug, title, verifiedTools }) => ({ slug, title, verifiedTools }),
    ),
  }
}

export const content = publishContent(approved)
