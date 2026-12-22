import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { draftFrom, packDraft, textFor, withText } from '../src/services/posterDraft.js'

describe('AI Poster drafts per platform', () => {
  it('falls back to the shared text, and changes one platform only', () => {
    const draft = withText({ text: 'Shared' }, 'x', 'Short')
    assert.equal(textFor(draft, 'x'), 'Short')
    assert.equal(textFor(draft, 'linkedin'), 'Shared')
  })

  it('saves LinkedIn’s text as the main one', () => {
    const draft = { text: '', versions: { instagram: 'IG', linkedin: 'LI', x: 'X' } }
    assert.deepEqual(packDraft(draft, ['instagram', 'linkedin']), { text: 'LI', channels: ['instagram', 'linkedin'], versions: { instagram: 'IG' } })
    assert.deepEqual(packDraft(draft, ['x']), { text: 'X', channels: ['x'], versions: {} })
  })

  it('keeps what the AI left alone, and leaves out what was never written', () => {
    const media = { type: 'image', idea: 'Old' }
    const result = { drafts: { x: { text: 'New', title: '' }, linkedin: { text: '' }, youtube: { text: 'About it', title: 'Title' }, facebook: { text: '' } } }
    const draft = draftFrom(result, ['x', 'linkedin', 'youtube', 'facebook'], { x: 'Old', linkedin: 'LI' }, { linkedin: media })
    assert.deepEqual(draft, { text: 'LI', channels: ['x', 'linkedin', 'youtube'], versions: { x: 'New', linkedin: 'LI', youtube: 'Title\n\nAbout it' }, medias: { linkedin: media } })
  })
})
