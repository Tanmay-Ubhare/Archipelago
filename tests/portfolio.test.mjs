import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { content, publishContent } from '../src/content/index.ts'
import { renderPortfolio } from '../src/portfolio.ts'

const template = readFileSync(new URL('../sea/index.html', import.meta.url), 'utf8')

test('the reading view uses native links and matching jump targets', () => {
  const html = renderPortfolio(template, content)
  assert.match(html, /<h1>Tanmay Ubhare<\/h1>/)
  assert.match(html, /<nav aria-label="Portfolio sections">/)
  for (const { url } of content.links) assert.ok(html.includes(`href="${url}"`))
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) {
    assert.equal(html.split(`id="${target}"`).length, 2)
  }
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
