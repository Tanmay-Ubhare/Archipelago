import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { content, publishContent } from '../src/content/index.ts'
import { renderPortfolio } from '../src/app/portfolio.ts'
import { projectLink, projectSlug } from '../src/app/navigation.ts'

const template = readFileSync(new URL('../sea/index.html', import.meta.url), 'utf8')

test('the shipyard renders the shared verified contribution and exact pull request', () => {
  const page = renderPortfolio(template,content)
  const console = page.split('id="contribution-console"')[1].split('</article>')[0]
  const contribution = content.contributions[0]
  assert.ok(page.includes(contribution.summary))
  assert.ok(console.includes(contribution.repository) && console.includes(contribution.testing))
  assert.match(console,/data-pr href="https:\/\/github.com\/holzerjm\/mass-ai-atlas\/pull\/62"/)
  assert.doesNotMatch(page,/truecharts-domain-calc\/pull\/41/)
  const empty = renderPortfolio(template,{...content,contributions:[]})
  assert.doesNotMatch(empty,/\bdata-(?:contribution|pr)(?=\s|=)/)
})

test('the observatory uses published nonempty skill groups and valid project links', () => {
  const panel = data => renderPortfolio(template,data).split('id="skill-console"')[1].split('</div>')[0]
  const html = panel(content)
  assert.equal([...html.matchAll(/data-skill hidden/g)].length,content.skillGroups.length)
  for (const group of content.skillGroups) {
    assert.ok(html.includes(group.title))
    for (const tool of group.verifiedTools) assert.ok(html.includes(tool))
  }
  for (const [, slug] of html.matchAll(/data-study href="#\/projects\/([^"]+)"/g))
    assert.ok(content.projects.some(project => project.slug === slug))
  assert.doesNotMatch(panel({...content,skillGroups:[
    {slug:'empty',title:'Empty skills',verifiedTools:[]},
  ]}),/data-skill|Empty skills/)
})

test('the career timeline shares published roles, dates and project links with Quick Portfolio', () => {
  const timeline = data => renderPortfolio(template,data).split('id="career-console"')[1].split('</article>')[0]
  const html = timeline(content)
  for(const role of content.roles) {
    assert.ok(html.includes(role.organization))
    assert.ok(html.includes(role.dates))
    assert.ok(html.includes(role.responsibilities[0]))
  }
  assert.match(html,/data-study href="#\/projects\/advocate-diary"/)
  assert.doesNotMatch(html,/data-record-index/)
  assert.doesNotMatch(timeline({...content,roles:[]}),/data-record|Yellow Cube/)
  const role={...content.roles[0],dates:'',outcome:undefined,verifiedTools:undefined,projects:[]}
  const incomplete=timeline({...content,roles:[role]})
  assert.match(incomplete,/Yellow Cube/)
  assert.doesNotMatch(incomplete,/undefined|data-study/)
})

test('the lighthouse exposes only the published contact actions', () => {
  const html = renderPortfolio(template, content)
  const station = html.split('data-page="contact"')[1].split('</div>')[0]
  const urls = [...station.matchAll(/href="([^"]+)"/g)].map(match => match[1])
  assert.deepEqual(urls, [...content.links, ...(content.resume ? [content.resume] : [])].map(link => link.url))
  assert.ok(station.includes(content.profile.name))
})

test('copied links use the static sea path and drop transient search and hash state', () => {
  const url = projectLink('https://portfolio.example/sea/index.html?waveTime=15#boat', 'ai-chatbot')
  assert.equal(url, 'https://portfolio.example/sea/#/projects/ai-chatbot')
  assert.equal(projectSlug(new URL(url).hash), 'ai-chatbot')
  for (const hash of ['#/projects/', '#/projects/../home', '#/projects/ai-chatbot/1', '#boat']) {
    assert.equal(projectSlug(hash), undefined)
  }
})

test('Project Island uses the published fallback or escaped project content with media', () => {
  const panel = projects => renderPortfolio(template, { ...content, projects }).split('class="dock-projects"')[1]
  assert.match(panel([]), /Explore my GitHub/)
  const page = panel([{ type: 'project', slug: 'sample', title: 'A & B', summary: '<example>', status: 'Demo', role: 'Author', verifiedTools: [], decisions: [],
    media: [{ src: '/sample.png', alt: '"Sample"' }],
    links: [{ title: 'Visit', url: 'https://example.org/' }],
  }])
  assert.match(page, /src="\/sample.png" alt="&quot;Sample&quot;"/)
  assert.match(page, /A &amp; B[\s\S]+&lt;example&gt;[\s\S]+href="https:\/\/example.org\/"/)
  assert.doesNotMatch(page, /Explore my GitHub/)
})

test('the reading view uses native links and matching jump targets', () => {
  const html = renderPortfolio(template, content)
  assert.match(html, /<h1>Tanmay Ubhare<\/h1>/)
  assert.match(html, /<nav aria-label="Portfolio sections">/)
  for (const { url } of content.links) assert.ok(html.includes(`href="${url}"`))
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id)
  assert.equal(ids.length, new Set(ids).size)
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(target), target)
  assert.doesNotMatch(html, /{{|<canvas|three\.js|renderer/i)
  assert.match(html, /<button id="explore"[^>]*hidden>/)
  assert.match(html, /<script type="module" src="\/src\/app\/entry\.ts"><\/script>/)
})

test('empty groups and drafts leave no headings or navigation links', () => {
  const data = publishContent([
    { type: 'profile', name: 'Sample', slug: 'sample', visibility: 'published' },
    { type: 'skill-group', title: 'Empty', slug: 'empty', verifiedTools: [], visibility: 'published' },
    { type: 'project', title: 'Draft', slug: 'draft', visibility: 'draft' },
  ])
  assert.doesNotMatch(renderPortfolio(template, data), /<nav|<section|<h2|Draft|Empty/)
})

test('populated sections appear with escaped text and a matching jump link', () => {
  const data = { ...content, skillGroups: [
    { slug: 'tools', title: 'Tools & <examples>', verifiedTools: ['A&B'] },
  ] }
  const html = renderPortfolio(template, data)
  assert.match(html, /href="#skills">Technical Skills<\/a>/)
  assert.match(html, /<section id="skills"/)
  assert.match(html, /Tools &amp; &lt;examples&gt;/)
  assert.match(html, /A&amp;B/)
})

test('Quick Portfolio and harbour panels use the same project and profile records', () => {
  const html = renderPortfolio(template, content)
  const [reading, boat] = html.split('<dialog id="sea"')
  for (const item of content.projects) {
    assert.ok(reading.includes(item.summary))
    assert.ok(boat.includes(item.summary))
    assert.ok(boat.includes(`class="label">${item.status}</p>`))
  }
  for (const paragraph of content.profile.about) {
    assert.ok(reading.includes(paragraph))
    assert.ok(boat.includes(paragraph))
  }
  assert.match(reading, /href="#ai-chatbot">AI Chatbot<\/a>/)
  assert.doesNotMatch(html, /pull\/41|mailto:|Private-note|Jewellery AI|Smart Classroom|Invoice OCR/i)
})

test('both reading surfaces share project URLs and each published record has a detail dialog', () => {
  const html = renderPortfolio(template, content)
  const [chat] = content.projects
  const [reading, rest] = html.split('<dialog id="sea"')
  const [showcase] = rest.split('<dialog class="study"')
  for (const project of content.projects) {
    assert.ok(reading.includes(`href="#/projects/${project.slug}"`))
    assert.ok(showcase.includes(`href="#/projects/${project.slug}"`))
    assert.equal(html.split(`id="/projects/${project.slug}"`).length, 2)
  }
  const story = html.split('<dialog class="study"')[1].split('</dialog>')[0]
  for (const part of [chat.problem, chat.role, chat.solution, ...chat.decisions, chat.outcome,
    chat.caseStudy.limitations, ...chat.caseStudy.workflow.map(step => step.action), chat.links[0].url]) {
    assert.ok(story.includes(part))
  }
  assert.doesNotMatch(story, /<img|type="range"|demo|undefined/i)
  assert.match(story, /href="#\/projects\/advocate-diary"/)
  assert.match(story, /Copy project link/)
})

test('optional media and comparison require alt text and omit private metadata', () => {
  const before = { src: '/before.webp', alt: 'Original & unedited', notes: 'private-note' }
  const after = { src: '/after.webp', alt: 'Edited image' }
  const project = { ...content.projects[0], slug: 'private-fixture', visibility: 'published',
    media: [after], links: [], caseStudy: { comparison: { before, after } } }
  const render = () => renderPortfolio(template, publishContent([{ ...content.profile, type: 'profile', visibility: 'published' }, project]))
  const html = render()
  assert.match(html, /type="range".*aria-label="Percentage of before image visible"/)
  assert.match(html, /alt="Original &amp; unedited"/)
  assert.doesNotMatch(html, /private-note|View repository/)
  before.alt = ''
  assert.throws(render, /Missing media/)
  project.visibility = 'draft'
  assert.doesNotMatch(render(), /private-fixture|before.webp|after.webp/)
})
