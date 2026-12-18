// POST /api/ai/plan
//   body: { company?, slots: [{ date, theme, channels: [...], topic? }] }   (at most 60)
//   → { titles: [string, ...] (same order as slots), model, ai: true }
//
// Writes a fresh post idea (a short title) for each planned slot in the
// Planner's "Plan with AI". The page still picks the channels and times
// itself; if this fails it keeps its built-in idea bank.

import { AI_SETUP_HINT, aiReady, writeJson } from '../_lib/ai.js'
import { HttpError, allowMethods, assertSameOrigin, clientIp, readJson, route, send } from '../_lib/http.js'
import { limit } from '../_lib/rateLimit.js'
import { requirePage } from '../_lib/session.js'

const MAX_SLOTS = 60

const SYSTEM = `You plan social media posts for an Indian construction and infrastructure group (roads, bridges, metro, buildings).
For each numbered slot, write one specific, varied post idea for the named company as a short title of at most 70 characters, matching the slot's theme and channels.
Do not repeat ideas. No made-up numbers, names, awards or project names. Plain English, no hashtags, no emojis, no quotation marks.
Return only the JSON asked for.`

export default route(async (req, res) => {
  allowMethods(req, 'POST')
  assertSameOrigin(req)
  await requirePage(req, 'planner')
  await limit('ai-plan', clientIp(req), 20, 60 * 60)
  if (!aiReady()) throw new HttpError(503, `AI planning is not set up: ${AI_SETUP_HINT}.`)

  const body = await readJson(req, 32 * 1024)
  const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
  const slots = (Array.isArray(body.slots) ? body.slots : []).slice(0, MAX_SLOTS)
  if (!slots.length) throw new HttpError(400, 'There is nothing to plan.')

  const lines = slots.map((x, i) => {
    const chans = (Array.isArray(x?.channels) ? x.channels : []).map((c) => s(c, 20)).filter(Boolean).join(', ')
    const topic = s(x?.topic, 200)
    return `${i + 1}. ${s(x?.date, 10)} · theme: ${s(x?.theme, 60) || 'any'} · channels: ${chans || 'any'}${topic ? ` · keep close to: ${topic}` : ''}`
  })
  const prompt = `Company: ${s(body.company, 80) || 'Patel Infrastructure'}\nSlots:\n${lines.join('\n')}\n\nReturn "titles": exactly ${slots.length} titles, one per slot, in the same order.`
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['titles'],
    properties: { titles: { type: 'array', items: { type: 'string' } } },
  }

  const { data, model } = await writeJson({ system: SYSTEM, prompt, schema, name: 'plan', log: req.log })
  const titles = slots.map((_, i) => s(data?.titles?.[i], 100))
  req.log.info('ai.plan_written', { slots: slots.length, model })
  send(res, 200, { titles, model, ai: true })
})
