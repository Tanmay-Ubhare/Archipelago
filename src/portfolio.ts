import type { content } from './content'

type Portfolio = typeof content
type Exhibit = Portfolio['projects'][number] | Portfolio['contributions'][number]

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function externalLink({ title, url }: Portfolio['links'][number]) {
  return `<a href="${escapeHtml(url)}">${escapeHtml(title)} <span aria-hidden="true">↗</span></a>`
}

function exhibit(item: Exhibit) {
  return `<article id="${item.slug}">
    <h3>${escapeHtml(item.title)}</h3>
    <p class="label">${escapeHtml(item.status)}</p>
    <p>${escapeHtml(item.summary)}</p>
    ${item.links?.map(externalLink).join('') ?? ''}
  </article>`
}

function skills(group: Portfolio['skillGroups'][number]) {
  return `<article id="${group.slug}">
    <h3>${escapeHtml(group.title)}</h3>
    <p>${group.verifiedTools.map(escapeHtml).join(', ')}</p>
  </article>`
}

function experience(role: Portfolio['roles'][number]) {
  return `<article id="${role.slug}">
    <h3>${escapeHtml(role.title)} · ${escapeHtml(role.organization)}</h3>
    <p>${escapeHtml(role.dates)}</p>
    <ul>${role.responsibilities.map(text => text ? `<li>${escapeHtml(text)}</li>` : '').join('')}</ul>
  </article>`
}

// Render the same native links and landmarks in Vite dev and the static build.
export function renderPortfolio(template: string, data: Portfolio) {
  const sections = [
    { id: 'projects', title: 'Projects', entries: data.projects.map(exhibit) },
    { id: 'skills', title: 'Skills', entries: data.skillGroups.filter(g => g.verifiedTools.length).map(skills) },
    { id: 'experience', title: 'Experience', entries: data.roles.map(experience) },
    { id: 'open-source', title: 'Open Source', entries: data.contributions.map(exhibit) },
    { id: 'contact', title: 'Contact', entries: data.links.map(externalLink) },
  ].filter(section => section.entries.length)

  const jumps = sections.map(({ id, title }) => `<a href="#${id}">${title}</a>`)
  const slots = {
    name: escapeHtml(data.profile.name),
    navigation: jumps.length ? `<nav aria-label="Portfolio sections">${jumps.join('')}</nav>` : '',
    sections: sections.map(({ id, title, entries }) =>
      `<section id="${id}" tabindex="-1" aria-labelledby="${id}-title">
        <h2 id="${id}-title">${title}</h2>
        <div class="entries">${entries.join('')}</div>
      </section>`
    ).join('\n'),
  }
  return template.replace(/{{(name|navigation|sections)}}/g, (_, key: keyof typeof slots) => slots[key])
}
