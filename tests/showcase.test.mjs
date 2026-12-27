import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { content } from '../src/content/index.ts'
import { renderPortfolio } from '../src/portfolio.ts'
import { destinations } from '../src/sea/world.ts'

const template = readFileSync(new URL('../sea/index.html', import.meta.url), 'utf8')
test('one destination and one accessible selector serve every published project', () => {
  assert.deepEqual(destinations.filter(d => d.contentId === 'projects').map(d => d.id), ['projects'])
  const html = renderPortfolio(template, content)
  assert.equal(html.match(/id="selector"/g).length, 1)
  assert.equal(html.match(/data-project="/g).length, content.projects.length)
  for (const project of content.projects) {
    const plaque = html.split('data-project="' + project.slug + '"')[1].split('</article>')[0]
    for (const text of [project.title, project.category, project.status, project.summary, project.role, ...project.verifiedTools]) {
      assert.ok(plaque.includes(text), text)
    }
    assert.equal(plaque.includes('data-study'), Boolean(project.caseStudy))
    for (const link of project.links ?? []) assert.ok(plaque.includes(link.url))
    assert.equal(plaque.includes('<img'), Boolean(project.media?.length))
  }
})

test('gallery sources remain inert until selected and have independent controls', () => {
  const media = [{src:'/private-a.webp',alt:'View A'}, {src:'/private-b.webp',alt:'View B'}]
  const project = {...content.projects[0],media,caseStudy:undefined,links:[]}
  const html = renderPortfolio(template,{...content,projects:[project]})
  const [start,rest] = html.split('<template>')
  const [gallery,end] = rest.split('</template>')
  assert.doesNotMatch(start+end,/private-[ab]/)
  for (const asset of media) assert.ok(gallery.includes(asset.alt) && gallery.includes(asset.src))
  for (const name of ['Previous project','Next project','Previous screenshot','Next screenshot']) {
    assert.ok(html.includes('aria-label="' + name + '"'))
  }
})
