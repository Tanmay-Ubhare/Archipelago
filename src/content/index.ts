type Entry = {
  slug: string
  visibility: 'draft' | 'published'
}

export type Profile = Entry & {
  type: 'profile'
  name: string
  title?: string
  introduction?: string
  about?: readonly string[]
  specializations?: readonly string[]
  interests?: readonly string[]
}

export type PublicLink = Entry & {
  type: 'link'
  title: string
  url?: string
}

export type Resume = Entry & {
  type: 'resume'
  title: string
  url?: string
  updated?: string
}

type ImageAsset = { src: string; alt: string }

type Exhibit = Entry & {
  title: string
  summary: string
  role: string
  problem: string
  decisions: readonly string[]
  outcome: string
  verifiedTools: readonly string[]
  media?: readonly ImageAsset[]
  links?: readonly PublicLink[]
}

export type Project = Exhibit & {
  type: 'project'
  category?: string
  status: 'prototype' | 'in-progress' | 'completed' | 'live' | 'archived'
  solution?: string
  architecture?: string
  features?: readonly string[]
  challenges?: readonly string[]
  caseStudy?: {
    workflow?: readonly { label: string; action: string }[]
    limitations?: string
    comparison?: { before: ImageAsset; after: ImageAsset }
  }
}

export type Contribution = Exhibit & {
  type: 'contribution'
  status: 'open' | 'merged' | 'closed'
  repository: string
  issue: string
  pullRequest?: number
  testing?: string
  linkComparison?: boolean
}

export type Role = Entry & {
  type: 'role'
  started?: string
  projects?: readonly string[]
  title: string
  organization: string
  dates: string
  responsibilities: readonly [string, string, string?]
  verifiedTools?: readonly string[]
  outcome?: string
}

export type SkillGroup = Entry & {
  type: 'skill-group'
  title: string
  practice?: string
  verifiedTools: readonly string[]
  projects?: readonly string[]
}

export type ContentRecord = Profile | PublicLink | Project | Contribution | Role | SkillGroup | Resume
type ApprovedRecord = ContentRecord & {
  visibility: 'published'
  links?: readonly (PublicLink & { visibility: 'published' })[]
}

// Only approved copy belongs in this module. Keep leads and evidence in docs.
const approved = [
  {
    type: 'profile', slug: 'tanmay-ubhare', visibility: 'published', name: 'Tanmay Ubhare',
    title: 'Full-stack developer',
    introduction: 'I build web applications and AI tools with TypeScript and Python.',
    about: [
      'I work across the parts of an app that users see and the services behind them. I built a chat interface that streams replies from a Python backend and contributed to the frontend of a team-built case management tool for advocates.',
      'I like working on the details people notice during everyday use, from following a reply as it arrives to recognizing a link without relying on colour.',
    ],
    specializations: ['Full-stack web development', 'Frontend integration', 'Applied AI'],
    interests: ['Python', 'Streaming interfaces', 'Web accessibility', 'Open-source software'],
  },
  {
    type: 'link', slug: 'github', visibility: 'published',
    title: 'GitHub', url: 'https://github.com/Tanmay-Ubhare',
  },
  {
    type: 'link', slug: 'linkedin', visibility: 'published',
    title: 'LinkedIn', url: 'https://www.linkedin.com/in/tanmay-ubhare/',
  },
  {
    type: 'project', slug: 'ai-chatbot', visibility: 'published', title: 'AI Chatbot', status: 'prototype',
    category: 'Conversational AI',
    summary: 'A chat app that streams replies as they arrive and lets you find past conversations by title.',
    role: 'I added streamed replies, updated the chat interface and integrated Supabase.',
    problem: 'Waiting for a long answer leaves the reader staring at an empty chat. How can they start reading early and still find the conversation later?',
    solution: 'The chat shows the first words as they arrive. Each conversation has a title and an ID so readers can find a thread and pick it up again.',
    architecture: 'Supabase handles sign-in and stores conversations so readers can return to their chat history.',
    decisions: ['Streaming lets readers start sooner, but the browser has to assemble the reply piece by piece. The client sends the conversation ID with follow-up messages to keep them in the same thread.'],
    features: ['Streamed replies', 'Chat title search', 'Markdown rendering', 'Model selection'],
    outcome: 'The prototype connects the streaming endpoint to the chat window. The repository includes both implementations and local setup instructions.',
    challenges: ['A new chat needs to keep its place on screen while the server assigns it an ID.'],
    caseStudy: {
      workflow: [
        { label: 'Next.js', action: 'Send the question and, for a follow-up, the conversation ID.' },
        { label: 'FastAPI', action: 'Receive the request and start the reply stream.' },
        { label: 'LangGraph', action: 'Manage the state of the reply as the model generates it.' },
        { label: 'Next.js', action: 'Read server-sent events and update the same message on screen.' },
      ],
      limitations: 'Response times and reliability under load have not been verified.',
    },
    verifiedTools: ['TypeScript', 'Next.js', 'React', 'Tailwind CSS', 'Python', 'FastAPI', 'LangGraph', 'Supabase'],
    links: [
      { type: 'link', slug: 'chatbot-repository', visibility: 'published', title: 'View repository', url: 'https://github.com/Tanmay-Ubhare/Chatbot' },
    ],
  },
  {
    type: 'project', slug: 'advocate-diary', visibility: 'published', title: 'Advocate Diary', status: 'completed',
    category: 'Legal technology',
    summary: 'A team-built case management tool that brings hearing schedules, case records and task tracking into one workspace.',
    role: 'I worked mainly on frontend integration and the user experience for the legal workflows.',
    problem: 'Advocates need to see hearings, assigned tasks and case documents together while working on a case.',
    solution: 'The team built a diary and case dashboard around case histories, schedules and assigned work.',
    architecture: 'The team used Next.js, React and TypeScript for the interface, Next.js API routes on Node.js, and PostgreSQL with Prisma.',
    decisions: [],
    features: ['Hearing schedules', 'Case and hearing history', 'Task tracking', 'Case documents'],
    outcome: 'The team completed the Legal Assistant Tool internship project through Yellow Cube with guidance from Just Chambers.',
    verifiedTools: ['Next.js', 'React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Prisma'],
  },
  {
    type: 'role', slug: 'yellow-cube-internship', visibility: 'published',
    title: 'Project intern', organization: 'Yellow Cube', dates: 'January–April 2025',
    started: '2025-01', projects: ['advocate-diary'],
    responsibilities: [
      'Integrated frontend views for the Advocate Diary and helped shape how users navigate case management tasks.',
      'Collaborated on the Legal Assistant Tool with industry guidance from Just Chambers.',
    ],
    verifiedTools: ['Next.js', 'React', 'TypeScript'],
    outcome: 'Completed the team internship project in April 2025.',
  },
  {
    type: 'contribution', slug: 'mass-ai-atlas', visibility: 'published', title: 'Mass AI Atlas', status: 'merged',
    repository: 'holzerjm/mass-ai-atlas', issue: 'Issue #56 identified inline links on the events page that relied on colour alone.',
    pullRequest: 62, linkComparison: true,
    testing: 'The pull request reports that the events accessibility test passed. The full Playwright run had 30 passes and one timeout. The directory accessibility test passed when rerun individually.',
    summary: 'Underlined inline links on the events page so readers can recognize links without relying on colour.',
    role: 'I updated the generator, rebuilt the events page and removed the matching accessibility test exception.',
    problem: 'Links in the submission paragraph, event listings and footer were difficult to distinguish from surrounding text.',
    decisions: ['Apply underlines in the generator so the fix survives regenerating the HTML.'],
    outcome: 'PR #62 was merged and closed issue #56.',
    verifiedTools: ['HTML', 'CSS', 'JavaScript', 'Playwright'],
    links: [
      { type: 'link', slug: 'atlas-pull-request', visibility: 'published', title: 'Pull request #62', url: 'https://github.com/holzerjm/mass-ai-atlas/pull/62' },
      { type: 'link', slug: 'atlas-original-issue', visibility: 'published', title: 'Original issue #56', url: 'https://github.com/holzerjm/mass-ai-atlas/issues/56' },
    ],
  },
  { type: 'skill-group', slug: 'programming-languages', visibility: 'published', title: 'Programming languages', practice: 'Typed the chat interface in TypeScript, used Python for its API and updated the Atlas generator in JavaScript.', verifiedTools: ['TypeScript', 'Python', 'JavaScript'], projects: ['ai-chatbot', 'mass-ai-atlas'] },
  { type: 'skill-group', slug: 'frontend', visibility: 'published', title: 'Frontend development', practice: 'Built streamed chat views and integrated case-management screens. Improved how inline links read on the Atlas events page.', verifiedTools: ['HTML', 'CSS', 'React', 'Next.js', 'Tailwind CSS'], projects: ['ai-chatbot', 'advocate-diary', 'mass-ai-atlas'] },
  { type: 'skill-group', slug: 'backend', visibility: 'published', title: 'Backend development', practice: 'Used FastAPI for the chat API and worked on a team project built with Next.js API routes.', verifiedTools: ['FastAPI', 'Node.js', 'Next.js API routes'], projects: ['ai-chatbot', 'advocate-diary'] },
  { type: 'skill-group', slug: 'databases', visibility: 'published', title: 'Databases', practice: 'Integrated Supabase for chat history. The Advocate Diary team used PostgreSQL and Prisma for case records.', verifiedTools: ['Supabase', 'PostgreSQL', 'Prisma'], projects: ['ai-chatbot', 'advocate-diary'] },
  { type: 'skill-group', slug: 'applied-ai', visibility: 'published', title: 'AI and machine learning', practice: 'Integrated a language model workflow using LangGraph in the chat prototype.', verifiedTools: ['LangGraph', 'Language model integration'], projects: ['ai-chatbot'] },
  { type: 'skill-group', slug: 'integrations', visibility: 'published', title: 'Automation and integrations', practice: 'Streamed replies with server-sent events and connected sign-in to Supabase Auth.', verifiedTools: ['Server-sent events', 'Supabase Auth'], projects: ['ai-chatbot'] },
  { type: 'skill-group', slug: 'development-tools', visibility: 'published', title: 'Development tools', practice: 'Updated the Atlas generator and removed the matching Playwright accessibility test exception in a GitHub pull request.', verifiedTools: ['Git', 'GitHub', 'Playwright'], projects: ['mass-ai-atlas'] },
] satisfies ApprovedRecord[]

export function publishContent(records: readonly ContentRecord[]) {
  const slugs = new Set<string>()
  function identify({ slug, visibility }: Entry) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`Invalid slug: ${slug}`)
    if (slugs.has(slug)) throw new Error(`Duplicate slug: ${slug}`)
    slugs.add(slug)
    return visibility === 'published'
  }

  function link({ slug, title, url }: Pick<PublicLink, 'slug' | 'title' | 'url'>) {
    if (!url?.trim()) return []
    if (!URL.canParse(url)) throw new Error(`Invalid public URL: ${slug}`)
    const target = new URL(url)
    if (target.protocol !== 'https:' || target.username || target.password) {
      throw new Error(`Invalid public URL: ${slug}`)
    }
    return [{ slug, title, url: target.href }]
  }

  const published = records.filter(identify)
  const profiles = published.filter(item => item.type === 'profile')
  if (profiles.length !== 1) throw new Error('Expected one published profile')
  const { slug, name, title, introduction, about, specializations, interests } = profiles[0]

  function image({ slug, title }: Exhibit, { src, alt }: ImageAsset) {
    if (!src.trim() || !alt.trim()) throw new Error(`Missing media source or alt text: ${slug}`)
    const local = /^\/(?!\/)[a-z0-9_/-]+\.[a-z0-9]+$/i.test(src)
    if (!local && !link({ slug, title, url: src }).length) throw new Error(`Invalid media URL: ${slug}`)
    return { src, alt }
  }

  function study(item: Project) {
    if (!item.caseStudy) return
    const { workflow, limitations, comparison } = item.caseStudy
    return {
      workflow: workflow?.map(({ label, action }) => ({ label, action })),
      limitations,
      comparison: comparison && {
        before: image(item, comparison.before), after: image(item, comparison.after),
      },
    }
  }

  function exhibit(item: Exhibit) {
    const { slug, title, summary, role, problem, decisions, outcome, verifiedTools } = item
    const media = item.media?.map(asset => image(item, asset))
    return {
      slug, title, summary, role, problem, decisions, outcome, verifiedTools,
      media, links: item.links?.filter(identify).flatMap(link),
    }
  }

  const projects = published.filter(item => item.type === 'project').map(item => ({
    type: item.type, status: item.status, ...exhibit(item), solution: item.solution,
    architecture: item.architecture, features: item.features, challenges: item.challenges,
    caseStudy: study(item), category: item.category,
  }))
  const contributions = published.filter(item => item.type === 'contribution').map(item => ({
    type: item.type, status: item.status, ...exhibit(item), repository: item.repository, issue: item.issue,
    pullRequest: item.pullRequest, testing: item.testing, linkComparison: item.linkComparison,
  }))
  const related = new Set([...projects, ...contributions].map(item => item.slug))
  const resume = published.filter(item => item.type === 'resume').flatMap(item =>
    link(item).map(entry => ({ ...entry, updated: item.updated })))
  if (resume.length > 1) throw new Error('Expected at most one published résumé URL')

  return {
    profile: { slug, name, title, introduction, about, specializations, interests },
    links: published.filter(item => item.type === 'link').flatMap(link),
    resume: resume[0],
    projects,
    contributions,
    roles: published.filter(item => item.type === 'role').map(
      ({ slug, title, organization, dates, started, responsibilities, verifiedTools, outcome, projects: relatedProjects }) =>
        ({ slug, title, organization, dates, started, responsibilities, verifiedTools, outcome,
          projects: relatedProjects?.filter(id => projects.some(project => project.slug === id)) }),
    ),
    skillGroups: published.filter(item => item.type === 'skill-group').map(
      ({ slug, title, practice, verifiedTools, projects }) =>
        ({ slug, title, practice, verifiedTools, projects: projects?.filter(id => related.has(id)) }),
    ),
  }
}

export const content = publishContent(approved)
