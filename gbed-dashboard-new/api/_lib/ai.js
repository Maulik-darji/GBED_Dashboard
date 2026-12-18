// One place for every AI call the site makes (server only; the browser never
// sees a key). Routes call writeJson() and get back data that matches a JSON
// schema, whichever provider is set up:
//
//   1. Groq      GROQ_API_KEY       console.groq.com → API Keys   (used first)
//                GROQ_MODEL         optional, default openai/gpt-oss-120b
//   2. Anthropic ANTHROPIC_API_KEY  console.anthropic.com → API keys
//                ANTHROPIC_MODEL    optional, default claude-opus-5-5
//
// Every request to a provider goes through reserve() in aiBudget.js first, which
// enforces the spending limit. Never call a provider without it. Retries are few
// and counted; nothing here repeats by itself without an end.
//
// With neither set, aiReady() is false and pages use their built-in templates.

import Anthropic from '@anthropic-ai/sdk'
import { costOf, maxTokensIn, reserve } from './aiBudget.js'
import { HttpError } from './http.js'

const env = (k) => process.env[k]?.trim() || ''

/** 'groq', 'anthropic' or '' (no AI). */
export const aiProvider = () => (env('GROQ_API_KEY') ? 'groq' : env('ANTHROPIC_API_KEY') ? 'anthropic' : '')
export const aiReady = () => Boolean(aiProvider())
/** What to tell people when AI is off. */
export const AI_SETUP_HINT = 'add GROQ_API_KEY (or ANTHROPIC_API_KEY) to .env.local, or in Vercel’s environment variables'

/**
 * Ask the AI for JSON matching `schema` (every object: additionalProperties
 * false, every property required).
 * @returns {Promise<{ data: any, model: string, provider: string }>}
 */
export async function writeJson({ system, prompt, schema, name = 'reply', maxTokens = 8000, log, onWait }) {
  const provider = aiProvider()
  if (!provider) throw new HttpError(503, `AI is not set up: ${AI_SETUP_HINT}.`)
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
async function groqCall(payload, log, onWait, waits = 3) {
  const bill = await reserve(costOf(payload.model, maxTokensIn(payload) + (payload.stream ? SEARCH_INPUT_TOKENS : 0), payload.max_completion_tokens) + (payload.stream ? SEARCH_FEE_USD : 0), log)
  let res
  try {
    res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('GROQ_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      // Short enough that a stuck search still leaves time to write the post
      signal: AbortSignal.timeout(payload.stream ? 45_000 : 60_000),
    })
  } catch (err) {
    log?.error('ai.groq_unreachable', { reason: err?.message })
    throw new HttpError(502, 'Could not reach Groq. Check the internet connection and try again.')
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
    return groqCall(payload, log, onWait, waits - 1)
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
 * text for writeJson() to use. Groq only: '' with any other provider.
 *
 * The reply is streamed so people can watch: onEvent gets
 * { kind: 'thought' | 'search' | 'page', text } as Groq works.
 */
export async function searchWeb(question, log, onEvent = () => {}) {
  if (aiProvider() !== 'groq') return ''
  // Search uses a lot of the allowance, and each model has its own. Start with
  // one that is not the writer's; if it is used up, try the writer's.
  const models = [...new Set([env('GROQ_SEARCH_MODEL') || 'openai/gpt-oss-20b', env('GROQ_MODEL') || 'openai/gpt-oss-120b'])]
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
      }, log, i === models.length - 1 ? waiting(onEvent) : undefined))
      break
    } catch (err) {
      if (err.status !== 429 || i === models.length - 1) throw err
      onEvent({ kind: 'thought', text: err.message })
    }
  }

  let content = ''
  let thought = ''
  const flush = () => {
    if (thought.trim()) onEvent({ kind: 'thought', text: thought.trim().slice(0, 600) })
    thought = ''
  }
  for await (const chunk of sse(res.body)) {
    if (chunk.error) {
      log?.error('ai.groq_failed', { reason: chunk.error.message })
      throw new HttpError(502, `The AI could not answer: ${String(chunk.error.message || 'search failed').slice(0, 200)}`)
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
        if (url) onEvent({ kind: 'page', text: url })
      }
    }
  }
  flush()
  await bill.settle(costOf(model, usage?.prompt_tokens, usage?.completion_tokens) + SEARCH_FEE_USD)
  log?.info('ai.web_searched', { model, inputTokens: usage?.prompt_tokens, outputTokens: usage?.completion_tokens })
  // Drop the 【0†L8-L11】 citation marks
  return content.replace(/【[^】]*】/g, '').trim()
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
  const model = env('ANTHROPIC_MODEL') || 'claude-opus-5-5'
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
      output_config: { format: { type: 'json_schema', schema } },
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
  await bill.settle(parts.reduce((sum, u) => sum + costOf(u?.model || model, u?.input_tokens, u?.output_tokens), 0))
  if (message.stop_reason === 'refusal') throw new HttpError(422, 'The AI declined this request. Try wording it differently.')
  if (message.stop_reason === 'max_tokens') throw new HttpError(502, 'The AI ran out of room. Ask for less and try again.')
  const data = parse(message.content.find((b) => b.type === 'text')?.text, log)
  log?.info('ai.anthropic_ok', { model: message.model, inputTokens: message.usage?.input_tokens, outputTokens: message.usage?.output_tokens })
  return { data, model: message.model, provider: 'anthropic' }
}

function parse(text, log) {
  try {
    return JSON.parse(String(text || '').replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ''))
  } catch {
    log?.error('ai.reply_unreadable', {})
    throw new HttpError(502, 'The AI reply could not be read. Try again.')
  }
}
