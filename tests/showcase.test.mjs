import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { content } from '../src/content/index.ts'
import { renderPortfolio } from '../src/app/portfolio.ts'
import { destinations } from '../src/sea/world/world.ts'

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
    assert.ok(plaque.includes(`data-study href="#/projects/${project.slug}"`))
    for (const link of project.links ?? []) assert.ok(plaque.includes(link.url))
    assert.equal(plaque.includes('<img'), Boolean(project.media?.length))
  }
})

test('gallery sources remain inert until selected and have independent controls', () => {
  const media = [{src:'/private-a.webp',alt:'View A'}, {src:'/private-b.webp',alt:'View B'}]
  const project = {...content.projects[0],media,caseStudy:undefined,links:[]}
  const html = renderPortfolio(template,{...content,projects:[project]})
  const [,showcase] = html.split('class="dock-projects"')
  const [start,rest] = showcase.split('<template>')
  const [gallery,end] = rest.split('</template>')
  assert.doesNotMatch(start+end.split('</article>')[0],/private-[ab]/)
  for (const asset of media) assert.ok(gallery.includes(asset.alt) && gallery.includes(asset.src))
  for (const name of ['Previous project','Next project','Previous screenshot','Next screenshot']) {
    assert.ok(html.includes('aria-label="' + name + '"'))
  }
})

import { ShowcaseState } from '../src/sea/exhibits/showcaseState.ts'
import { SlideCache } from '../src/sea/exhibits/showcaseMedia.ts'

test('cyclic navigation keeps a complete committed record during requests and cancels on exit', () => {
  const state=new ShowcaseState([{id:'first',images:[1,2,3]},{id:'last',images:[]}])
  state.frame(true,.1,false)
  assert.equal(state.mode,'opening')
  state.frame(true,1,false)
  assert.equal(state.mode,'active')
  assert.deepEqual(state.slide(-1),{project:0,photo:2})
  const stale=state.begin(state.slide(1))
  const current=state.begin(state.project(-1))
  assert.equal(state.id,'first')
  assert.equal(state.commit(stale),false)
  assert.ok(state.commit(current))
  assert.equal(state.id,'last')
  assert.equal(state.count,0)
  assert.equal(state.next,0)
  assert.equal(state.previous,0)
  assert.deepEqual(state.slide(1),{project:1,photo:0})
  const pending=state.begin(state.project(1))
  state.cancel()
  state.frame(false,.05,false)
  assert.equal(state.mode,'closing')
  assert.equal(state.commit(pending),false)
  state.frame(false,.1,true)
  assert.equal(state.mode,'inactive')
  state.frame(true,0,true)
  assert.equal(state.mode,'active')
  assert.equal(state.id,'last')
})

test('gallery coalesces requests, bounds concurrent loads and disposes evicted textures', async t => {
  const images=[]
  const original=globalThis.Image
  globalThis.Image=class {
    constructor(){images.push(this)}
    removeAttribute(){}
  }
  t.after(()=>{if(original)globalThis.Image=original;else delete globalThis.Image})
  const cache=new SlideCache(2)
  const first=cache.load('a')
  assert.equal(cache.load('a'),first)
  const b=cache.load('b')
  assert.equal(await cache.load('speculative',true),null)
  const c=cache.load('c')
  assert.equal(await first,null)
  images[1].onload()
  images[2].onload()
  let released=0
  const pinned=await b
  cache.retain(pinned)
  pinned.addEventListener('dispose',()=>released++)
  const other=await c
  other.addEventListener('dispose',()=>released++)
  const d=cache.load('d')
  images[3].onload()
  assert.ok(await d)
  assert.equal(released,1)
  assert.equal(await cache.load('b'),pinned)
  const late=cache.load('e')
  cache.dispose()
  assert.equal(await late,null)
  assert.equal(released,2)
})

test('only committed selections update each project’s remembered image',()=>{
  const state=new ShowcaseState([{id:'a',images:[1,2,3]},{id:'b',images:[4]}])
  state.commit(state.begin(state.slide(-1)))
  const stale=state.begin(state.slide(1))
  state.commit(state.begin(state.project(1)))
  assert.equal(state.commit(stale),false)
  assert.deepEqual(state.slide(-1),{project:1,photo:0})
  assert.deepEqual(state.project(1),{project:0,photo:2})
})
