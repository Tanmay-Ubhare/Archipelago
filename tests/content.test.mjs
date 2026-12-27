import assert from 'node:assert/strict'
import { test } from 'node:test'
import { content, publishContent } from '../src/content/index.ts'

const profile = { type: 'profile', slug: 'author', name: 'Sample', visibility: 'published' }
const link = { type: 'link', slug: 'sample', title: 'Sample', visibility: 'published' }

test('starts with the confirmed profile and both public links', () => {
  assert.equal(content.profile.name, 'Tanmay Ubhare')
  assert.equal(content.links.find(item => item.slug === 'github')?.url, 'https://github.com/Tanmay-Ubhare')
  assert.equal(content.links.find(item => item.slug === 'linkedin')?.url, 'https://www.linkedin.com/in/tanmay-ubhare/')
})

test('rejects slug collisions across record types, including drafts', () => {
  const duplicate = { ...link, slug: profile.slug, url: 'https://example.org/' }
  for (const visibility of ['published', 'draft']) {
    assert.throws(() => publishContent([profile, { ...duplicate, visibility }]), /Duplicate slug: author/)
  }
})

test('excludes drafts, private fields and missing links at both levels', () => {
  const draft = { ...link, slug: 'private-link', visibility: 'draft', url: 'https://example.org/private' }
  const project = {
    type: 'project', slug: 'sample-project', title: 'Sample project', visibility: 'published',
    status: 'prototype', summary: 'Sample summary', role: 'Developer', problem: 'Sample problem',
    decisions: ['Sample decision'], outcome: 'Sample outcome', verifiedTools: [],
    links: [draft, { ...link, url: '  ' }], evidence: 'private-note',
  }
  const result = publishContent([
    { ...profile, notes: 'private-note' }, project, { ...link, slug: 'missing' },
    { ...project, slug: 'private-draft', visibility: 'draft' },
  ])
  assert.deepEqual(result.links, [])
  assert.deepEqual(result.projects.map(item => item.slug), ['sample-project'])
  assert.deepEqual(result.projects[0].links, [])
  assert.doesNotMatch(JSON.stringify(result), /private/)
})

test('rejects unsafe link targets', () => {
  assert.throws(() => publishContent([profile, { ...link, url: 'javascript:void(0)' }]), /Invalid public URL/)
})

test('skill references and résumé metadata only expose published material', () => {
  const group = { type: 'skill-group', title: 'Tools', slug: 'tools', verifiedTools: ['Python'],
    projects: ['sample-project', 'unpublished-project', 'missing'], visibility: 'published' }
  const project = { type: 'project', title: 'Sample project', slug: 'sample-project', visibility: 'published' }
  const resume = { type: 'resume', title: 'Résumé', slug: 'resume', url: 'https://example.org/resume.pdf',
    visibility: 'draft', updated: '2026-12', source: 'private-note' }
  const records = [profile, group, project, { ...project, slug: 'unpublished-project', visibility: 'draft' }]
  const hidden = publishContent([...records, resume])
  assert.deepEqual(hidden.skillGroups[0].projects, ['sample-project'])
  assert.equal(hidden.resume, undefined)
  const published = publishContent([...records, { ...resume, visibility: 'published' }])
  assert.deepEqual(published.resume, {
    slug: 'resume', title: 'Résumé', url: 'https://example.org/resume.pdf', updated: '2026-12',
  })
  assert.throws(() => publishContent([profile, {
    ...project, media: [{ src: '//example.org/picture.png', alt: 'Screenshot' }],
  }]), /Invalid public URL/)
})

test('production records retain verified attribution and omit unsupported candidates', () => {
  assert.deepEqual(content.projects.map(item => [item.slug, item.status]), [
    ['ai-chatbot', 'prototype'], ['advocate-diary', 'completed'],
  ])
  assert.equal(content.roles[0].organization, 'Yellow Cube')
  assert.equal(content.contributions[0].status, 'merged')
  assert.equal(content.contributions[0].links[0].url, 'https://github.com/holzerjm/mass-ai-atlas/pull/62')
  assert.equal(content.resume, undefined)
  assert.doesNotMatch(JSON.stringify(content), /pull\/41|mailto:|smart-classroom|invoice-ocr|jewellery-ai/i)
})
