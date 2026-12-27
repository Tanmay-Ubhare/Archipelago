import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { content, publishContent } from '../src/content/index.ts'
import { renderPortfolio } from '../src/portfolio.ts'

const template = readFileSync(new URL('../sea/index.html', import.meta.url), 'utf8')

test('Project Island uses the published fallback or escaped project content with media', () => {
  const panel = projects => renderPortfolio(template, { ...content, projects }).split('class="dock-projects"')[1]
  assert.match(panel([]), /Explore my GitHub/)
  const page = panel([{ slug: 'sample', title: 'A & B', summary: '<example>', status: 'Demo', role: 'Author', verifiedTools: [],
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
  assert.match(html, /<script type="module" src="\/src\/entry\.ts"><\/script>/)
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
  assert.match(html, /href="#skills">Skills<\/a>/)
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

test('both project actions open one verified story without empty media or demo controls', () => {
  const html = renderPortfolio(template, content)
  const [chat] = content.projects
  assert.equal(html.split('href="#/projects/ai-chatbot"').length, 3)
  assert.equal(html.split('id="/projects/ai-chatbot"').length, 2)
  const story = html.split('<dialog class="study"')[1].split('</dialog>')[0]
  for (const part of [chat.problem, chat.role, chat.solution, ...chat.decisions, chat.outcome,
    chat.caseStudy.limitations, ...chat.caseStudy.workflow.map(step => step.action), chat.links[0].url]) {
    assert.ok(story.includes(part))
  }
  assert.doesNotMatch(story, /<img|type="range"|demo|undefined|advocate-diary/i)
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
