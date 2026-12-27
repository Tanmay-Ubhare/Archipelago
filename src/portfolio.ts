import type { content } from './content'

type Portfolio = typeof content
type Project = Portfolio['projects'][number]
type Exhibit = Portfolio['projects'][number] | Portfolio['contributions'][number]

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function externalLink({ title, url }: Portfolio['links'][number]) {
  return `<a href="${escapeHtml(url)}">${escapeHtml(title)} <span aria-hidden="true">↗</span></a>`
}

function gallery(item: Project) {
  const image = ({ src, alt }: { src: string; alt: string }) =>
    `<img loading="lazy" decoding="async" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}">`
  const pair = item.caseStudy?.comparison
  return (item.media?.map(image).join('') ?? '') + (pair ? `
    <figure class="comparison">
      ${image(pair.after)}${image(pair.before)}
      <figcaption><span>Before</span><span>After</span></figcaption>
      <input type="range" min="0" max="100" value="50" aria-label="Percentage of before image visible">
    </figure>` : '')
}

function architecture(item: Project) {
  const flow = item.caseStudy?.workflow
  if (!flow?.length && !item.architecture) return ''
  return `<h3>How it works</h3>
    ${flow?.length ? `<ol class="workflow">${flow.map(step =>
      `<li><strong>${escapeHtml(step.label)}</strong> ${escapeHtml(step.action)}</li>`).join('')}</ol>` : ''}
    ${item.architecture ? `<p>${escapeHtml(item.architecture)}</p>` : ''}`
}

function caseStudy(item: Project) {
  if (!item.caseStudy) return ''
  function copy(title: string, ...lines: (string | undefined)[]) {
    const body = lines.map(line => line ? `<p>${escapeHtml(line)}</p>` : '').join('')
    return body ? `<h3>${title}</h3>${body}` : ''
  }
  return `<dialog class="study" id="/projects/${item.slug}" aria-labelledby="study-${item.slug}">
    <div class="dock-bar">
      <span class="label">Case study</span>
      <a href="#projects" data-dismiss>Close <span aria-hidden="true">×</span></a>
    </div>
    <div class="dock-copy">
      <p class="label">${escapeHtml(item.status.replaceAll('-', ' '))}</p>
      <h2 id="study-${item.slug}">${escapeHtml(item.title)}</h2>
      <p class="standfirst">${escapeHtml(item.summary)}</p>
      ${gallery(item)}
      ${copy('The problem', item.problem)}
      ${copy('My contribution', item.role, item.solution)}
      ${architecture(item)}
      ${copy('Key features', item.features?.join(' · '))}
      ${copy('Engineering decisions', ...item.challenges ?? [], ...item.decisions)}
      ${copy('Technology stack', item.verifiedTools.join(', '))}
      ${copy('Results and limitations', item.outcome, item.caseStudy.limitations)}
      <div class="dock-links">${item.links?.map(externalLink).join('') ?? ''}</div>
    </div>
  </dialog>`
}

function plaque(item: Project) {
    return `<article data-project="${item.slug}" hidden>
      <h3>${escapeHtml(item.title)}</h3>
      <div class="overview" tabindex="0">
        <p class="label">${escapeHtml(item.status.replaceAll('-', ' '))}</p>
        <strong>${escapeHtml(item.category ?? 'Project')}</strong>
        <p>${escapeHtml(item.summary)}</p>
        ${item.links?.map(link => `<small>${escapeHtml(link.url.replace(/^https:\/\//,''))}</small>`).join('') ?? ''}
      </div>
      <div class="credits" tabindex="0">
        ${item.role ? `<h4>My role</h4><p>${escapeHtml(item.role)}</p>` : ''}
        ${item.verifiedTools.length ? `<h4>Technology</h4><p>${item.verifiedTools.map(escapeHtml).join(' · ')}</p>` : ''}
      </div>
      <div class="project-links">
        ${item.caseStudy ? `<a data-study href="#/projects/${item.slug}" aria-haspopup="dialog">Read case study</a>` : ''}
        ${item.links?.map(link => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer"
          aria-label="${escapeHtml(link.title)} (opens a new tab)">${escapeHtml(link.title)} ↗</a>`).join('') ?? ''}
      </div>
      <template>${item.media?.map(m => `<img src="${escapeHtml(m.src)}" alt="${escapeHtml(m.alt)}">`).join('') ?? ''}</template>
    </article>`
}

function exhibit(item: Exhibit) {
  const study = item.type === 'project' && item.caseStudy
  return `<article id="${item.slug}">
    <h3>${escapeHtml(item.title)}</h3>
    <p class="label">${escapeHtml(item.status.replaceAll('-', ' '))}</p>
    <p>${escapeHtml(item.summary)}</p>
    ${item.type === 'contribution' ? `<p>${escapeHtml(item.role)}</p>` : ''}
    ${study ? `<a data-study href="#/projects/${item.slug}" aria-haspopup="dialog"
      aria-label="Read case study for ${escapeHtml(item.title)}">Read case study <span aria-hidden="true">→</span></a>`
      : item.links?.map(externalLink).join('') ?? ''}
  </article>`
}

function skills(group: Portfolio['skillGroups'][number], exhibits: readonly Exhibit[]) {
  const examples = exhibits.filter(item => group.projects?.includes(item.slug))
  return `<article id="${group.slug}">
    <h3>${escapeHtml(group.title)}</h3>
    <p>${group.verifiedTools.map(escapeHtml).join(', ')}</p>
    ${examples.length ? `<p>${examples.map(item => `<a href="#${item.slug}">${escapeHtml(item.title)}</a>`).join(' · ')}</p>` : ''}
  </article>`
}

function experience(role: Portfolio['roles'][number]) {
  return `<article id="${role.slug}">
    <h3>${escapeHtml(role.title)} · ${escapeHtml(role.organization)}</h3>
    <p>${escapeHtml(role.dates)}</p>
    <ul>${role.responsibilities.map(text => text ? `<li>${escapeHtml(text)}</li>` : '').join('')}</ul>
    ${role.verifiedTools?.length ? `<p>${role.verifiedTools.map(escapeHtml).join(', ')}</p>` : ''}
    ${role.outcome ? `<p>${escapeHtml(role.outcome)}</p>` : ''}
  </article>`
}

// Render the same native links and landmarks in Vite dev and the static build.
export function renderPortfolio(template: string, data: Portfolio) {
  const exhibits = [...data.projects, ...data.contributions]
  const contacts = [...data.links, ...(data.resume ? [data.resume] : [])]
  const { title, introduction, about, specializations, interests } = data.profile
  const roleLine = title ? `<p>${escapeHtml(title)}</p>` : ''
  const bio = about?.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('') ?? ''
  const aboutDetails = [
    specializations?.length ? `<p>Areas of focus include ${specializations.map(escapeHtml).join(', ')}.</p>` : '',
    interests?.length ? `<p>I’m interested in ${interests.map(escapeHtml).join(', ')}.</p>` : '',
  ].join('')
  const sections = [
    { id: 'about', title: 'About', entries: bio ? [`<article>${bio}${aboutDetails}</article>`] : [] },
    { id: 'projects', title: 'Projects', entries: data.projects.map(item => exhibit(item)) },
    { id: 'skills', title: 'Skills', entries: data.skillGroups.filter(g => g.verifiedTools.length).map(group => skills(group, exhibits)) },
    { id: 'experience', title: 'Experience', entries: data.roles.map(experience) },
    { id: 'open-source', title: 'Open Source', entries: data.contributions.map(item => exhibit(item)) },
    { id: 'contact', title: 'Contact', entries: contacts.map(externalLink) },
  ].filter(section => section.entries.length)

  const jumps = sections.map(({ id, title }) => `<a href="#${id}">${title}</a>`)
  const github = data.links.find(link => link.slug === 'github')
  const projects = data.projects.map(plaque).join('')
  const slots = {
    studies: data.projects.map(caseStudy).join(''),
    name: escapeHtml(data.profile.name),
    introduction: roleLine + (introduction ? `<p>${escapeHtml(introduction)}</p>` : ''),
    dockAbout: roleLine + (bio || `<p>Welcome to my corner of the Konkan coast. I’m ${escapeHtml(data.profile.name)}.</p>`) + aboutDetails,
    profiles: contacts.map(externalLink).join(''),
    dockProjects: projects || (github
      ? `<p>Browse my public repositories on GitHub for code, documentation and recent changes.</p>
         ${externalLink({ ...github, title: 'Explore my GitHub' })}`
      : '<p>Visit Quick Portfolio for my published work.</p>'),
    navigation: jumps.length ? `<nav aria-label="Portfolio sections">${jumps.join('')}</nav>` : '',
    sections: sections.map(({ id, title, entries }) =>
      `<section id="${id}" tabindex="-1" aria-labelledby="${id}-title">
        <h2 id="${id}-title">${title}</h2>
        <div class="entries">${entries.join('')}</div>
      </section>`
    ).join('\n'),
  }
  return template.replace(/{{(name|introduction|dockAbout|navigation|sections|profiles|dockProjects|studies)}}/g,
    (_, key: keyof typeof slots) => slots[key])
}
