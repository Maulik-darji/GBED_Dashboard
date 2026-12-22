import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { factBlocks, inlineParts } from '../src/services/factsText.js'

describe('facts shown without markdown', () => {
  it('makes titles, list items and text', () => {
    const blocks = factBlocks('**Facts about the road (2026)**\n\n- **2026-02-26** – Lowest bid of **₹1,238 cr** (source: Projects Today).\n---\n1. Second\nPlain line')
    assert.deepEqual(blocks.map((b) => b.type), ['title', 'item', 'item', 'text'])
    assert.deepEqual(blocks[1].parts, [{ text: '2026-02-26', bold: true }, { text: ' – Lowest bid of ' }, { text: '₹1,238 cr', bold: true }, { text: ' (source: Projects Today).' }])
    assert.ok(!JSON.stringify(blocks).includes('**'))
  })

  it('makes links of addresses, with or without a name', () => {
    assert.deepEqual(inlineParts('See [NHAI](https://nhai.gov.in/a) or https://example.com/b.'), [{ text: 'See ' }, { text: 'NHAI', href: 'https://nhai.gov.in/a' }, { text: ' or ' }, { text: 'https://example.com/b', href: 'https://example.com/b' }, { text: '.' }])
    assert.deepEqual(inlineParts('**https://example.com/a**'), [{ text: 'https://example.com/a', href: 'https://example.com/a', bold: true }])
  })

  it('drops a mark that was never closed', () => assert.deepEqual(inlineParts('**cut off here'), [{ text: 'cut off here' }]))
})
