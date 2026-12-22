import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fitsOnX, postLength } from '../src/services/postLength.js'

describe('length of a post', () => {
  it('counts like X does', () => {
    for (const [text, length] of [
      ['Hello, world! 👋', 16], // the example in X's documentation
      ['👷🏽‍♂️', 2], ['🇮🇳', 2], ['1️⃣', 2], ['🚧✨', 4], ['道路', 4],
      ['It’s done – “on time”…', 23], ['₹500', 5], ['સુરત', 4],
      [`See https://patelinfra.com/${'a'.repeat(80)}`, 27], ['Visit patelinfra.com.', 30], ['ho@patelinfra.com', 17],
    ]) assert.equal(postLength(text, 'x'), length, text)
  })

  it('counts plainly elsewhere', () => assert.equal(postLength('See https://patelinfra.com', 'linkedin'), 26))

  it('finds where a post on X is full', () => {
    assert.equal(fitsOnX('a'.repeat(300)), 280)
    assert.equal(fitsOnX('👋'.repeat(141)), 280) // 140 of them, two code units each
    assert.equal(fitsOnX('Short 👋'), 'Short 👋'.length)
  })
})
