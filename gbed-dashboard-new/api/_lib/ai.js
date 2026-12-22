// One place for every AI call the site makes (server only; the browser never
// sees a key). Routes call writeJson() and get back data that matches a JSON
// schema, whichever provider is set up:
//
//   1. Groq      GROQ_API_KEY       console.groq.com → API Keys   (used first)
//                GROQ_MODEL         optional, default openai/gpt-oss-120b
//   2. Anthropic ANTHROPIC_API_KEY  console.anthropic.com → API keys
//                ANTHROPIC_MODEL    optional, default claude-haiku-5-5 (the cheapest)
//                ANTHROPIC_EFFORT   optional, default low: how hard it thinks (low … max)
//
// With both keys set, AI_PROVIDER picks the default writer: groq or claude.
// AI Poster can also pick one per request (writeJson's `provider`). There is
// no automatic switching: if the chosen one fails, the request fails. Web
// search uses the same one: Groq's browser search or Claude's web search.
//
// Every request to a provider goes through reserve() in aiBudget.js first, which
// enforces the spending limit. Never call a provider without it. Retries are few
// and counted; nothing here repeats by itself without an end.
//
// With neither set, aiReady() is false and pages use their built-in templates.

import Anthropic from '@anthropic-ai/sdk'
import { costOf, maxTokensIn, reserve } from './aiBudget.js'
import { recordClaudeSpend } from './claudeSpend.js'
import { HttpError } from './http.js'

const env = (k) => process.env[k]?.trim() || ''

const KEYS = { groq: 'GROQ_API_KEY', anthropic: 'ANTHROPIC_API_KEY' }
const CHOICES = { groq: 'groq', claude: 'anthropic', anthropic: 'anthropic' }

// AI_PROVIDER as written: 'groq', 'anthropic', '' (not set) or null (not understood)
const chosen = () => {
  const value = env('AI_PROVIDER').toLowerCase()
  return value ? CHOICES[value] || null : ''
}

/** 'groq', 'anthropic' or '' (no AI). */
export const aiProvider = () => {
  const pick = chosen()
  if (pick === null) return ''
  if (pick) return env(KEYS[pick]) ? pick : ''
  return env('GROQ_API_KEY') ? 'groq' : env('ANTHROPIC_API_KEY') ? 'anthropic' : ''
}
export const aiReady = () => Boolean(aiProvider())
/** Every provider with a key, in the order they are offered. */
export const aiProviders = () => Object.keys(KEYS).filter((p) => env(KEYS[p]))
const NAMES = { groq: 'Groq', anthropic: 'Claude' }

/** The provider for one request: `wanted` ('groq' or 'claude') when given, else the default. */
export function pickProvider(wanted) {
  const pick = wanted ? CHOICES[String(wanted).toLowerCase()] : ''
  if (wanted && !pick) throw new HttpError(400, 'Choose Groq or Claude.')
  if (!pick) return aiProvider()
  if (!env(KEYS[pick])) throw new HttpError(503, `${NAMES[pick]} is not set up: add ${KEYS[pick]} in .env.local, or in Vercel’s environment variables.`)
  return pick
}
/** The setting AI still needs, or '' when it is ready. */
export const aiMissing = () => {
  if (aiReady()) return ''
  const pick = chosen()
  return pick === null ? 'AI_PROVIDER' : KEYS[pick] || 'GROQ_API_KEY'
}
/** What to tell people when AI is off. */
export const aiSetupHint = () => {
  const pick = chosen()
  const where = 'in .env.local, or in Vercel’s environment variables'
  if (pick === null) return `AI_PROVIDER must be groq or claude (fix it ${where})`
  if (pick) return `AI_PROVIDER is ${env('AI_PROVIDER')}, so add ${KEYS[pick]} ${where}`
  return `add GROQ_API_KEY (or ANTHROPIC_API_KEY) ${where}`
}

/**
 * Ask the AI for JSON matching `schema` (every object: additionalProperties
 * false, every property required). provider: 'groq' or 'claude', else the default.
 * @returns {Promise<{ data: any, model: string, provider: string }>}
 */
export async function writeJson({ system, prompt, schema, name = 'reply', maxTokens = 8000, log, onWait, provider: wanted }) {
  const provider = pickProvider(wanted)
  if (!provider) throw new HttpError(503, `AI is not set up: ${aiSetupHint()}.`)
  return provider === 'groq'
    ? groq({ system, prompt, schema, name, maxTokens, log, onWait })
    : anthropic({ system, prompt, schema, maxTokens, log })
}

// ---------- Groq (OpenAI-compatible chat completions) ----------

// A web search: Groq feeds the pages it opens back in as input, which can't be
// known beforehand, and charges for each search and page on top
const SEARCH_INPUT_TOKENS = 200_000
const SEARCH_FEE_USD = 0.05

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'

async function groq({ system, prompt, schema, name, maxTokens, log, onWait }) {
  const model = env('GROQ_MODEL') || 'openai/gpt-oss-120b'
  const base = {
    model,
    max_completion_tokens: maxTokens,
    temperature: 0.7,
    messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
    ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
  }
  // Strict JSON schema where the model supports it; otherwise plain JSON mode
  // with the schema spelled out in the prompt.
  let reply = await groqCall({ ...base, response_format: { type: 'json_schema', json_schema: { name, schema, strict: true } } }, log, onWait)
  if (reply.unsupportedFormat) {
    base.messages[1].content += `\n\nReply with one JSON object that matches this JSON schema:\n${JSON.stringify(schema)}`
    reply = await groqCall({ ...base, response_format: { type: 'json_object' } }, log)
  }
  const choice = reply.body.choices?.[0]
  if (choice?.finish_reason === 'length') throw new HttpError(502, 'The AI ran out of room. Ask for less and try again.')
  const data = parse(choice?.message?.content, log)
  log?.info('ai.groq_ok', { model: reply.body.model, inputTokens: reply.body.usage?.prompt_tokens, outputTokens: reply.body.usage?.completion_tokens })
  return { data, model: reply.body.model || model, provider: 'groq' }
}

// With payload.stream the response itself is returned, to be read as it arrives.
// onWait: short rate limits are waited out (up to 3 times), telling the caller.
async function groqCall(payload, log, onWait, waits = 3, searchMs = 45_000) {
  const bill = await reserve(costOf(payload.model, maxTokensIn(payload) + (payload.stream ? SEARCH_INPUT_TOKENS : 0), payload.max_completion_tokens) + (payload.stream ? SEARCH_FEE_USD : 0), log)
  let res
  try {
    res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('GROQ_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      // Short enough that a stuck search still leaves time to write the post
      signal: AbortSignal.timeout(payload.stream ? searchMs : 60_000),
    })
  } catch (err) {
    const slow = err?.name === 'TimeoutError'
    log?.error('ai.groq_unreachable', { reason: err?.message, slow })
    throw Object.assign(
      new HttpError(slow ? 504 : 502, slow ? 'Groq took too long to answer.' : 'Could not reach Groq. Check the internet connection and try again.'),
      // A search is tried once more: Groq is sometimes slow or briefly unreachable
      payload.stream && { retry: slow ? 'Groq took too long. Trying once more' : 'Could not reach Groq. Trying once more' },
    )
  }
  if (res.ok && payload.stream) return { res, bill }
  const body = await res.json().catch(() => ({}))
  if (res.ok) {
    await bill.settle(costOf(payload.model, body.usage?.prompt_tokens, body.usage?.completion_tokens))
    return { body }
  }
  // Turned away before any work: free. A 400 for unreadable JSON comes after the writing.
  if (res.status < 500 && body?.error?.code !== 'json_validate_failed') await bill.settle(0)
  const wait = Math.ceil(Number(res.headers?.get('retry-after')))
  if (res.status === 429 && onWait && waits > 0 && wait > 0 && wait <= 30) {
    onWait(wait)
    await new Promise((r) => setTimeout(r, wait * 1000))
    return groqCall(payload, log, onWait, waits - 1, searchMs)
  }
  const reason = body?.error?.message || ''
  if (res.status === 400 && /response_format|json_schema|structured/i.test(reason) && payload.response_format?.type === 'json_schema') {
    return { unsupportedFormat: true }
  }
  log?.error('ai.groq_failed', { status: res.status, reason })
  if (res.status === 401 || res.status === 403) throw new HttpError(502, 'The Groq API key was refused. Check GROQ_API_KEY.')
  if (res.status === 429 && /per day/i.test(reason)) {
    const again = reason.match(/try again in ([\dhm.]+s)/i)?.[1]?.replace(/\.\d+s/, 's')
    throw new HttpError(429, `Groq’s daily limit for ${payload.model} is used up${again ? `. It frees up in ${again}` : ''}.`)
  }
  if (res.status === 429) throw new HttpError(429, 'The AI is busy (Groq rate limit). Try again in a minute.')
  if (res.status === 404) throw new HttpError(502, 'Groq does not offer that model. Check GROQ_MODEL.')
  throw new HttpError(502, `The AI could not answer (Groq API ${res.status}).`)
}

/**
 * Look something up with Groq's built-in web search (the search runs on Groq's
 * side). Search cannot be combined with a JSON schema, so this returns plain
 * text for writeJson() to use. Needs GROQ_API_KEY, even when AI_PROVIDER is
 * claude: '' without it.
 *
 * The reply is streamed so people can watch: onEvent gets
 * { kind: 'thought' | 'search' | 'page', text } as Groq works.
 */
export async function searchWeb(question, log, onEvent = () => {}, provider = '') {
  if (provider === 'anthropic') return claudeSearch(question, log, onEvent)
  if (!env('GROQ_API_KEY')) return ''
  // Search uses a lot of the allowance, and each model has its own. Start with
  // one that is not the writer's; if it is used up, try the writer's.
  const models = [...new Set([env('GROQ_SEARCH_MODEL') || 'openai/gpt-oss-20b', env('GROQ_MODEL') || 'openai/gpt-oss-120b'])]
  try {
    return await searchOnce(question, models, log, onEvent)
  } catch (err) {
    // Too much was read for one answer: once more, from the search results alone
    if (err.tooLong) {
      onEvent({ kind: 'thought', text: 'The pages were too long to read. Searching again, without opening pages' })
      return searchOnce(`${question}\n\nIMPORTANT: run one search only and do not open any page. Use what the search results themselves show, with their links.`, models, log, onEvent, 20_000)
    }
    // Slow, unreachable, or the model answered without searching: once more,
    // starting with the other model. A second failure is reported.
    if (err.retry) {
      onEvent({ kind: 'thought', text: err.retry })
      return searchOnce(`${question}\n\nUse the browser search tool now.`, [...models].reverse(), log, onEvent)
    }
    throw err
  }
}

async function searchOnce(question, models, log, onEvent, ms) {
  let model, res, bill, usage
  for (const [i, candidate] of models.entries()) {
    model = candidate
    onEvent({ kind: 'thought', text: `Searching with ${model}` })
    try {
      ;({ res, bill } = await groqCall({
        model,
        stream: true,
        stream_options: { include_usage: true },
        reasoning_effort: 'low',
        max_completion_tokens: 4000,
        tool_choice: 'required',
        tools: [{ type: 'browser_search' }],
        messages: [{ role: 'user', content: question }],
      }, log, i === models.length - 1 ? waiting(onEvent) : undefined, undefined, ms))
      break
    } catch (err) {
      if (err.status !== 429 || i === models.length - 1) throw err
      onEvent({ kind: 'thought', text: err.message })
    }
  }

  const pages = new Set()
  let content = ''
  let thought = ''
  const flush = () => {
    if (thought.trim()) onEvent({ kind: 'thought', text: thought.trim().slice(0, 600) })
    thought = ''
  }
  try {
    for await (const chunk of sse(res.body)) {
      if (chunk.error) {
        log?.error('ai.groq_failed', { reason: chunk.error.message })
        const reason = String(chunk.error.message || 'search failed')
        const skipped = /did not call a tool|tool_use_failed|failed to call a function/i.test(reason)
        throw Object.assign(new HttpError(502, skipped ? 'The search model answered without searching the web.' : `The AI could not answer: ${reason.slice(0, 200)}`), {
          tooLong: /reduce the length|context.{0,10}length|too (?:long|large)/i.test(reason),
          ...(skipped && { retry: 'The search model answered without searching. Trying once more' }),
        })
      }
      usage = chunk.usage || chunk.x_groq?.usage || usage
      const delta = chunk.choices?.[0]?.delta || {}
      if (delta.reasoning) thought += delta.reasoning
      if (delta.content) content += delta.content
      for (const tool of delta.executed_tools || []) {
        flush()
        if (!tool.output) continue // the start of a step; report it once it has run
        if (tool.name === 'browser.search') {
          let query = ''
          try { query = JSON.parse(tool.arguments).query } catch { /* not JSON */ }
          onEvent({ kind: 'search', text: query || 'the web' })
        } else if (tool.name === 'browser.open') {
          const url = tool.output.match(/URL:\s*(?:L\d+:\s*)?(https?:\/\/\S+)/)?.[1]
          if (url) {
            pages.add(url)
            onEvent({ kind: 'page', text: url })
          }
        }
      }
    }
  } catch (err) {
    if (err instanceof HttpError) throw err
    // The time ran out, or the connection dropped, while the answer was arriving
    const slow = err?.name === 'TimeoutError' || err?.name === 'AbortError'
    log?.error('ai.groq_search_cut', { reason: err?.message, slow })
    throw Object.assign(new HttpError(slow ? 504 : 502, slow ? 'Groq’s web search took too long.' : 'The connection to Groq dropped during the search.'), { retry: slow ? 'Groq took too long. Trying once more' : 'The connection to Groq dropped. Trying once more' })
  }
  flush()
  await bill.settle(costOf(model, usage?.prompt_tokens, usage?.completion_tokens) + SEARCH_FEE_USD)
  log?.info('ai.web_searched', { model, inputTokens: usage?.prompt_tokens, outputTokens: usage?.completion_tokens })
  // Drop the 【0†L8-L11】 citation marks
  const found = content.replace(/【[^】]*】/g, '').trim()
  // It sometimes only names its sources; the facts must be checkable, so the pages it read are added
  return /https?:\/\//.test(found) || !pages.size || found.length < 20 ? found : `${found}\n\n**Pages read**\n${[...pages].map((p) => `- ${p}`).join('\n')}`
}

/** onWait for groqCall that tells the watcher. */
export const waiting = (onEvent) => (seconds) => onEvent({ kind: 'thought', text: `Groq’s per-minute limit is reached. Waiting ${seconds} s, then trying again.` })

// Server-sent events → parsed "data:" objects
async function* sse(body) {
  const decoder = new TextDecoder()
  let buffer = ''
  for await (const bytes of body) {
    buffer += decoder.decode(bytes, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (!line.startsWith('data:') || line.includes('[DONE]')) continue
      try { yield JSON.parse(line.slice(5)) } catch { /* partial or keep-alive */ }
    }
  }
}

// ---------- Anthropic (Claude) ----------

async function anthropic({ system, prompt, schema, maxTokens, log }) {
  // maxRetries 0: a retry by the SDK would be a request the spending limit never saw
  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), timeout: 90_000, maxRetries: 0 })
  const model = env('ANTHROPIC_MODEL') || 'claude-haiku-5-5'
  // Low effort: less thinking, fewer tokens. Posts are short; a higher level costs more.
  const effort = ['low', 'medium', 'high', 'xhigh', 'max'].includes(env('ANTHROPIC_EFFORT')) ? env('ANTHROPIC_EFFORT') : 'low'
  const max_tokens = Math.max(maxTokens, 16000)
  // If the model declines, the API tries a suitable other one, and both can be charged
  const fallback = !model.startsWith('claude-haiku') // Haiku has none
  const tokensIn = maxTokensIn({ system, prompt, schema })
  const bill = await reserve(costOf(model, tokensIn, max_tokens) + (fallback ? costOf('claude-opus-5', tokensIn, max_tokens) : 0), log)
  let message
  try {
    message = await client.beta.messages.create({
      model,
      max_tokens,
      ...(fallback && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
      system,
      output_config: { effort, format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content: prompt }],
    })
  } catch (err) {
    if (err instanceof Anthropic.APIError && err.status < 500) await bill.settle(0) // turned away: free
    if (err instanceof Anthropic.AuthenticationError) throw new HttpError(502, 'The Anthropic API key was refused. Check ANTHROPIC_API_KEY.')
    if (err instanceof Anthropic.RateLimitError) throw new HttpError(429, 'The AI is busy. Try again in a minute.')
    if (err instanceof Anthropic.APIError) {
      log?.error('ai.anthropic_failed', { status: err.status, reason: err.message })
      throw new HttpError(502, `The AI could not answer (Anthropic API ${err.status ?? 'error'}).`)
    }
    throw err
  }
  const parts = message.usage?.iterations?.length ? message.usage.iterations : [message.usage]
  const spent = parts.reduce((sum, u) => sum + costOf(u?.model || model, u?.input_tokens, u?.output_tokens), 0)
  await bill.settle(spent)
  await recordClaudeSpend(spent, log)
  if (message.stop_reason === 'refusal') throw new HttpError(422, 'The AI declined this request. Try wording it differently.')
  if (message.stop_reason === 'max_tokens') throw new HttpError(502, 'The AI ran out of room. Ask for less and try again.')
  const data = parse(message.content.find((b) => b.type === 'text')?.text, log)
  log?.info('ai.anthropic_ok', { model: message.model, inputTokens: message.usage?.input_tokens, outputTokens: message.usage?.output_tokens })
  return { data, model: message.model, provider: 'anthropic' }
}

// Claude's web search: Anthropic runs the searches, Claude reads the results.
// $10 per 1,000 searches plus the tokens of what it reads, counted like any
// other request. Turned off for the organization in the Claude Console →
// Settings → Capabilities, it fails with a message saying so.
const CLAUDE_SEARCHES = 3 // at most, per request
const SEARCH_USD = 0.01 // each search
const SEARCH_READ_TOKENS = 200_000 // what the pages it reads can add, at most

async function claudeSearch(question, log, onEvent) {
  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), timeout: 120_000, maxRetries: 0 })
  const model = env('ANTHROPIC_MODEL') || 'claude-haiku-5-5'
  const max_tokens = 4000
  const bill = await reserve(costOf(model, SEARCH_READ_TOKENS, max_tokens) * 2 + CLAUDE_SEARCHES * SEARCH_USD, log)
  const tools = [{ type: 'web_search_20260318', name: 'web_search', max_uses: CLAUDE_SEARCHES, user_location: { type: 'approximate', country: 'IN', timezone: 'Asia/Kolkata' } }]
  const messages = [{ role: 'user', content: question }]
  const pages = new Set()
  let spent = 0
  let message
  onEvent({ kind: 'thought', text: `Searching with ${model}` })
  try {
    // A long search can pause part-way; it is carried on once
    for (let turn = 0; turn < 2; turn++) {
      const stream = client.messages.stream({ model, max_tokens, output_config: { effort: 'low' }, tools, messages })
      stream.on('contentBlock', (block) => {
        if (block.type === 'server_tool_use' && block.name === 'web_search' && block.input?.query) onEvent({ kind: 'search', text: String(block.input.query) })
        if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
          for (const r of block.content.slice(0, 3)) {
            if (r?.url && !pages.has(r.url)) { pages.add(r.url); onEvent({ kind: 'page', text: r.url }) }
          }
        }
      })
      message = await stream.finalMessage()
      const u = message.usage || {}
      spent += costOf(model, (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), u.output_tokens || 0) + (u.server_tool_use?.web_search_requests || 0) * SEARCH_USD
      if (message.stop_reason !== 'pause_turn') break
      messages.push({ role: 'assistant', content: message.content })
    }
  } catch (err) {
    if (spent) await bill.settle(spent)
    else if (err instanceof Anthropic.APIError && err.status < 500) await bill.settle(0) // turned away: free
    log?.error('ai.claude_search_failed', { status: err?.status, reason: err?.message })
    if (err instanceof Anthropic.AuthenticationError) throw new HttpError(502, 'The Anthropic API key was refused. Check ANTHROPIC_API_KEY.')
    if (err instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Claude is busy. Try again in a minute.')
    if (err instanceof Anthropic.BadRequestError && /web search/i.test(err.message)) throw new HttpError(503, 'Web search is turned off for your Claude organization. Switch it on in the Claude Console → Settings → Capabilities.')
    if (err?.name === 'APIConnectionTimeoutError') throw new HttpError(504, 'Claude’s web search took too long.')
    if (err instanceof Anthropic.APIConnectionError) throw new HttpError(502, 'Could not reach Claude. Check the internet connection and try again.')
    if (err instanceof Anthropic.APIError) throw new HttpError(502, `Claude’s web search failed (Anthropic API ${err.status ?? 'error'}).`)
    throw err
  }
  await bill.settle(spent)
  await recordClaudeSpend(spent, log)
  log?.info('ai.web_searched', { model, provider: 'anthropic', searches: message.usage?.server_tool_use?.web_search_requests, outputTokens: message.usage?.output_tokens })
  if (message.stop_reason === 'refusal') throw new HttpError(422, 'Claude declined this search. Try wording it differently.')
  // Its answer, and the pages it cited, so the facts can be checked
  const text = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim()
  const cited = [...new Set(message.content.flatMap((b) => (b.type === 'text' ? (b.citations || []).map((c) => c.url) : [])).filter(Boolean))]
  const sources = cited.length ? cited : [...pages]
  return /https?:\/\//.test(text) || !sources.length || text.length < 20 ? text : `${text}\n\n**Pages read**\n${sources.map((p) => `- ${p}`).join('\n')}`
}

function parse(text, log) {
  try {
    return JSON.parse(String(text || '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ''))
  } catch {
    log?.error('ai.reply_unreadable', {})
    throw new HttpError(502, 'The AI reply could not be read. Try again.')
  }
}
