// POST /api/ai/draft
//   body: { topic, theme?, tone?, channels: [...], notes? }
//   → { drafts: { <channel>: { text, title? } }, model, ai: true }
//
// Writes one post per platform with AI (Groq, or Claude as a backup; see
// api/_lib/ai.js), each fitted to that platform's length and style. The
// browser never sees the API key. Without a key the page uses its template.

import { AI_SETUP_HINT, aiReady, writeJson } from '../_lib/ai.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { CHANNELS, publishers } from '../_lib/publishers/index.js'
import { limit } from '../_lib/rateLimit.js'
import { requirePage } from '../_lib/session.js'

export { aiReady }

const STYLE = {
  linkedin: 'LinkedIn: professional and human, short paragraphs, a clear first line, 3 to 5 hashtags at the end, under 1,300 characters.',
  facebook: 'Facebook Page: friendly and conversational, 1 to 3 short paragraphs, at most 3 hashtags.',
  instagram: 'Instagram caption: warm, visual language that describes what is in the picture, line breaks, 5 to 10 hashtags at the end, under 2,000 characters.',
  x: 'X: one punchy post under 240 characters including hashtags, at most 2 hashtags. Leave room for a link.',
  youtube: 'YouTube: a video title of at most 90 characters in "title", and a description of 2 to 4 short paragraphs in "text".',
}

const SYSTEM = `You write social media posts for a personal account that is used to test an automatic posting dashboard.
Write in plain, natural English. No made-up facts, numbers, quotes, names or dates: if the topic does not give a detail, leave it out.
Never include placeholder text like [link] or <name>. Return only the JSON asked for.`

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)
  await requirePage(req, 'poster', 'publisher')
  await limit('ai-draft', clientIp(req), 20, 60 * 60)
  if (!aiReady()) throw new HttpError(503, `AI writing is not set up: ${AI_SETUP_HINT}.`)

  const body = await readJson(req, 16 * 1024)
  const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
  const topic = s(body.topic, 500)
  const channels = (Array.isArray(body.channels) ? body.channels : []).filter((c) => CHANNELS.includes(c))
  if (topic.length < 3) throw new HttpError(400, 'Write what the post is about first.')
  if (!channels.length) throw new HttpError(400, 'Pick at least one platform.')

  const schema = {
    type: 'object',
    additionalProperties: false,
    required: channels,
    properties: Object.fromEntries(channels.map((c) => [c, {
      type: 'object',
      additionalProperties: false,
      required: ['text', 'title'],
      properties: { text: { type: 'string' }, title: { type: 'string' } },
    }])),
  }

  const brief = [
    `Topic: ${topic}`,
    s(body.theme, 120) && `Theme: ${s(body.theme, 120)}`,
    s(body.tone, 40) && `Tone: ${s(body.tone, 40)}`,
    s(body.notes, 1000) && `Extra notes from the author: ${s(body.notes, 1000)}`,
    '',
    'Write one post for each of these platforms, following its style:',
    ...channels.map((c) => `- ${c}: ${STYLE[c]}`),
    '',
    'For every platform except YouTube, "title" is a short internal label of at most 60 characters.',
  ].filter((l) => l !== false && l !== '').join('\n')

  const { data: parsed, model } = await writeJson({ system: SYSTEM, prompt: brief, schema, name: 'posts', log: req.log })
  const drafts = Object.fromEntries(channels.map((c) => {
    const d = parsed?.[c] || {}
    return [c, { text: s(d.text, publishers[c].limit), title: s(d.title, 100) }]
  }))
  req.log.info('ai.draft_written', { channels, model })
  send(res, 200, { drafts, model, ai: true })
})
