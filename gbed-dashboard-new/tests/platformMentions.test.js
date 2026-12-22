import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { channels } from '../src/config/platforms.js'
import { mentionedPlatforms } from '../src/services/platformMentions.js'

describe('platforms named in a message to AI Poster', () => {
  const cases = [
    ['Find new projects in the infrastructure field and update the people on linkedin for that post', ['linkedin']],
    ['Post for Insta, FB and YT', ['instagram', 'facebook', 'youtube']],
    ['a linkdin post on safety week', ['linkedin']],
    ['write it on linked in', ['linkedin']],
    ['Tower B topping-out ceremony', []],
    ['Make it shorter', []],
    // X needs a hint that it is the platform
    ['Write this for X', ['x']],
    ['something to post on x.', ['x']],
    ['LinkedIn and X please', ['linkedin', 'x']],
    ['a tweet about the bridge', ['x']],
    ['Phase X is done, 2x faster, with an x-ray test', []],
    ['for x-ray testing of welds', []],
    // Named, but not wanted
    ['Make it shorter, not for Facebook', []],
    ['don’t post it on Instagram', []],
    ['Not on Instagram but on LinkedIn', ['linkedin']],
    ['without Facebook, only LinkedIn', ['linkedin']],
    // Not the platform itself
    ['Write about https://www.linkedin.com/posts/example', []],
    ['The road is linked in two places', []],
    ['A big rig on site', []],
  ]
  for (const [text, ids] of cases) it(text, () => assert.deepEqual(mentionedPlatforms(text), ids))

  it('knows every platform there is a button for', () => {
    assert.deepEqual(mentionedPlatforms(`Post on ${channels.map((c) => c.name).join(' and on ')}`), channels.map((c) => c.id))
  })
})
