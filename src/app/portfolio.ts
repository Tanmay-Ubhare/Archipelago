import type { content } from '../content'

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

function projectDetails(item: Project, projects: readonly Project[]) {
  function copy(title: string, ...lines: (string | undefined)[]) {
    const body = lines.map(line => line ? `<p>${escapeHtml(line)}</p>` : '').join('')
    return body ? `<h3>${title}</h3>${body}` : ''
  }
  const index = projects.indexOf(item)
  const neighbours = projects.length > 1 ? [
    [projects[(index - 1 + projects.length) % projects.length], 'Previous project'],
    [projects[(index + 1) % projects.length], 'Next project'],
  ] as const : []
  return `<dialog class="study" id="/projects/${item.slug}" aria-labelledby="study-${item.slug}">
    <div class="dock-bar">
      <span class="label">${item.caseStudy ? 'Case study' : 'Project overview'}</span>
      <a href="#projects" data-dismiss>Close <span aria-hidden="true">×</span></a>
    </div>
    <div class="dock-copy">
      <p class="label">${escapeHtml(item.status.replaceAll('-', ' '))}</p>
      <h2 id="study-${item.slug}" tabindex="-1">${escapeHtml(item.title)}</h2>
      <p class="standfirst">${escapeHtml(item.summary)}</p>
      ${gallery(item)}
      ${copy('The problem', item.problem)}
      ${copy('My contribution', item.role, item.solution)}
      ${architecture(item)}
      ${copy('Key features', item.features?.join(' · '))}
      ${copy('Engineering decisions', ...item.challenges ?? [], ...item.decisions)}
      ${copy('Technology stack', item.verifiedTools.join(', '))}
      ${copy(item.caseStudy?.limitations ? 'Results and limitations' : 'Outcome', item.outcome, item.caseStudy?.limitations)}
      <div class="dock-links">${item.links?.map(externalLink).join('') ?? ''}</div>
      <div class="share">
        <button type="button" data-copy>Copy project link</button>
        <p role="status" data-copy-status></p>
        <label hidden>Project link <input readonly type="url"></label>
      </div>
      ${neighbours.length ? `<nav class="study-neighbours" aria-label="Browse projects">${neighbours.map(([project, label]) =>
        `<a href="#/projects/${project.slug}" data-study><small>${label}</small>${escapeHtml(project.title)}</a>`).join('')}</nav>` : ''}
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
        <a data-study href="#/projects/${item.slug}" aria-haspopup="dialog">${item.caseStudy ? 'Read case study' : 'View project details'}</a>
        ${item.links?.map(link => `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer"
          aria-label="${escapeHtml(link.title)} (opens a new tab)">${escapeHtml(link.title)} ↗</a>`).join('') ?? ''}
      </div>
      <template>${item.media?.map(m => `<img src="${escapeHtml(m.src)}" alt="${escapeHtml(m.alt)}">`).join('') ?? ''}</template>
    </article>`
}

function exhibit(item: Exhibit) {
  const project = item.type === 'project'
  return `<article id="${item.slug}">
    <h3>${escapeHtml(item.title)}</h3>
    <p class="label">${escapeHtml(item.status.replaceAll('-', ' '))}</p>
    <p>${escapeHtml(item.summary)}</p>
    ${item.type === 'contribution' ? `<p>${escapeHtml(item.role)}</p>` : ''}
    ${project && item.media?.[0] ? `<img class="project-thumb" loading="lazy" decoding="async" src="${escapeHtml(item.media[0].src)}" alt="${escapeHtml(item.media[0].alt)}">` : ''}
    ${project ? `<a data-study href="#/projects/${item.slug}" aria-haspopup="dialog"
      aria-label="View details for ${escapeHtml(item.title)}">${item.caseStudy ? 'Read case study' : 'View project details'} <span aria-hidden="true">→</span></a>`
      : item.links?.map(externalLink).join('') ?? ''}
  </article>`
}

function contributionDisplay(item: Portfolio['contributions'][number]) {
  const pr = item.links?.find(link => item.pullRequest && new URL(link.url).hostname === 'github.com' &&
    new URL(link.url).pathname === '/' + item.repository + '/pull/' + item.pullRequest)
  return `<article data-contribution data-repository="${escapeHtml(item.repository)}" hidden>
    <h3>${escapeHtml(item.title)}</h3>
    <p class="contribution-status" data-status="${escapeHtml(item.status)}">${item.pullRequest ? 'PR #' + item.pullRequest + ' · ' : ''}${escapeHtml(item.status)}</p>
    <p>${escapeHtml(item.issue)}</p>
    <p>${escapeHtml(item.role)}</p>
    ${item.verifiedTools?.length ? `<p>${item.verifiedTools.map(escapeHtml).join(' · ')}</p>` : ''}
    <details><summary>Technical details and testing</summary>
      <p>${escapeHtml(item.summary)}</p>
      ${(item.decisions ?? []).map(text=>`<p>${escapeHtml(text)}</p>`).join('')}
      ${item.testing ? `<p>${escapeHtml(item.testing)}</p>` : ''}
      ${item.linkComparison ? `<div class="link-sample" aria-label="Illustration of the link treatment">
        <p>Before <span>Browse events</span></p><p>After <span>Browse events</span></p>
      </div>` : ''}
      ${item.outcome ? `<p>${escapeHtml(item.outcome)}</p>` : ''}
    </details>
    ${pr ? `<a data-pr href="${escapeHtml(pr.url)}" target="_blank" rel="noopener noreferrer">View pull request #${item.pullRequest} <span aria-hidden="true">↗</span></a>` : ''}
    ${item.links?.filter(link=>link!==pr).map(externalLink).join('') ?? ''}
  </article>`
}

function skills(group: Portfolio['skillGroups'][number], exhibits: readonly Exhibit[]) {
  const examples = exhibits.filter(item => group.projects?.includes(item.slug))
  return `<article id="${group.slug}">
    <h3>${escapeHtml(group.title)}</h3>
    <p>${group.verifiedTools.map(escapeHtml).join(', ')}</p>
    ${group.practice ? `<p>${escapeHtml(group.practice)}</p>` : ''}
    ${examples.length ? `<p>${examples.map(item => `<a href="#${item.slug}">${escapeHtml(item.title)}</a>`).join(' · ')}</p>` : ''}
  </article>`
}

function experience(role: Portfolio['roles'][number], projects: readonly Project[], exhibit = false) {
  const related = projects.filter(project => role.projects?.includes(project.slug))
  return `<article ${exhibit ? 'data-record hidden' : `id="${role.slug}"`}>
    <h3>${escapeHtml(role.title)} · ${escapeHtml(role.organization)}</h3>
    ${role.dates && !exhibit ? `<p>${escapeHtml(role.dates)}</p>` : ''}
    ${exhibit?'<details><summary>View role</summary>':''}
    <ul>${role.responsibilities.map(text => text ? `<li>${escapeHtml(text)}</li>` : '').join('')}</ul>
    ${exhibit?'</details><section><h4>Technology stack</h4>':''}
    ${role.verifiedTools?.length ? `<p>${role.verifiedTools.map(escapeHtml).join(', ')}</p>` : ''}
    ${role.outcome ? `<p>${escapeHtml(role.outcome)}</p>` : ''}
    ${exhibit?'</section>':''}
    ${related.map(project => `<a data-study href="#/projects/${project.slug}">${escapeHtml(project.title)} <span aria-hidden="true">↗</span></a>`).join('')}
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
    { id: 'about', title: 'About Me', entries: bio ? [`<article>${bio}${aboutDetails}</article>`] : [] },
    { id: 'projects', title: 'Projects', entries: data.projects.map(item => exhibit(item)) },
    { id: 'skills', title: 'Technical Skills', entries: data.skillGroups.filter(g => g.verifiedTools.length).map(group => skills(group, exhibits)) },
    { id: 'experience', title: 'Professional Experience', entries: data.roles.map(role=>experience(role,data.projects)) },
    { id: 'open-source', title: 'Open Source', entries: data.contributions.map(item => exhibit(item)) },
    { id: 'contact', title: 'Contact', entries: contacts.map(externalLink) },
  ].filter(section => section.entries.length)

  const jumps = sections.map(({ id, title }) => `<a href="#${id}">${title}</a>`)
  const github = data.links.find(link => link.slug === 'github')
  const projects = data.projects.map(plaque).join('')
  const roles = [...data.roles].sort((a,b)=>(a.started ?? '9999').localeCompare(b.started ?? '9999'))
  const slots = {
    studies: data.projects.map(item => projectDetails(item, data.projects)).join(''),
    name: escapeHtml(data.profile.name),
    introduction: roleLine + (introduction ? `<p>${escapeHtml(introduction)}</p>` : ''),
    dockAbout: roleLine + (bio || `<p>Welcome to my coastal harbour. I’m ${escapeHtml(data.profile.name)}.</p>`) + aboutDetails,
    profiles: contacts.map(externalLink).join(''),
    careerRecords: roles.map(role=>experience(role,data.projects,true)).join(''),
    contributionRecords: data.contributions.map(contributionDisplay).join(''),
    careerDates: roles.map((role,i)=>roles.length>1
      ? `<button type="button" data-record-index="${i}" aria-pressed="false">${escapeHtml(role.dates || role.organization)}</button>`
      : `<span>${escapeHtml(role.dates || role.organization)}</span>`).join(''),
    skillConsole: data.skillGroups.filter(group => group.verifiedTools.length).map(group => {
      const examples = exhibits.filter(item => group.projects?.includes(item.slug))
      return `<article data-skill hidden>
        <h3>${escapeHtml(group.title)}</h3>
        <p>${group.verifiedTools.map(escapeHtml).join(' · ')}</p>
        ${examples.map(item => `<a ${item.type === 'project'
          ? `data-study href="#/projects/${item.slug}"`
          : `href="${escapeHtml(item.links?.[0]?.url ?? '#open-source')}"`}>
          ${item.type==='project'?'View project · ':''}${escapeHtml(item.title)} <span aria-hidden="true">↗</span></a>`).join('')}
        ${group.practice ? `<p class="skill-note">${escapeHtml(group.practice)}</p>` : ''}
      </article>`
    }).join(''),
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
  return template.replace(/{{(name|introduction|dockAbout|navigation|sections|profiles|careerRecords|careerDates|contributionRecords|skillConsole|dockProjects|studies)}}/g,
    (_, key: keyof typeof slots) => slots[key])
}
