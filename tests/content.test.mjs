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
