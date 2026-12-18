// X (Twitter): posts to your own account with the X API v2, signed with
// OAuth 1.0a user keys (they do not expire).
//
// What you need (X charges per post on its pay-per-use plan, about $0.015 a
// post, $0.20 with a link; buy a few dollars of credits first):
//   1. developer.x.com → Projects & Apps → your app → User authentication
//      settings: App permissions "Read and write" (save this BEFORE step 3).
//   2. Keys and tokens → API Key and Secret → X_API_KEY, X_API_SECRET.
//   3. Keys and tokens → Access Token and Secret → Generate →
//      X_ACCESS_TOKEN, X_ACCESS_TOKEN_SECRET (they must say "Read and Write").
//
// This copy posts text (with the link in it). Images on X are not set up yet.
// Docs: docs.x.com/x-api/posts/manage-tweets/introduction

import { createHmac, randomBytes } from 'node:crypto'
import { request } from './net.js'

const keys = () => ({
  consumerKey: process.env.X_API_KEY?.trim() || '',
  consumerSecret: process.env.X_API_SECRET?.trim() || '',
  token: process.env.X_ACCESS_TOKEN?.trim() || '',
  tokenSecret: process.env.X_ACCESS_TOKEN_SECRET?.trim() || '',
})

// RFC 3986 percent-encoding, as OAuth 1.0a requires
const enc = (s) => encodeURIComponent(String(s)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

/** The OAuth 1.0a Authorization header. JSON bodies are not part of the signature. Exported for tests. */
export function oauthHeader(method, url, k = keys(), { nonce = randomBytes(16).toString('hex'), timestamp = Math.floor(Date.now() / 1000) } = {}) {
  const u = new URL(url)
  const oauth = {
    oauth_consumer_key: k.consumerKey,
    oauth_nonce: nonce,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(timestamp),
    oauth_token: k.token,
    oauth_version: '1.0',
  }
  const params = [...Object.entries(oauth), ...u.searchParams.entries()]
    .map(([a, b]) => [enc(a), enc(b)])
    .sort(([a1, b1], [a2, b2]) => (a1 === a2 ? (b1 < b2 ? -1 : 1) : a1 < a2 ? -1 : 1))
    .map(([a, b]) => `${a}=${b}`)
    .join('&')
  const base = [method.toUpperCase(), enc(`${u.origin}${u.pathname}`), enc(params)].join('&')
  const signature = createHmac('sha1', `${enc(k.consumerSecret)}&${enc(k.tokenSecret)}`).update(base).digest('base64')
  return 'OAuth ' + Object.entries({ ...oauth, oauth_signature: signature }).map(([a, b]) => `${enc(a)}="${enc(b)}"`).join(', ')
}

const signed = (method, url, opts = {}) => request('X', url, { ...opts, method, headers: { Authorization: oauthHeader(method, url) } })

// X counts every link as 23 characters
export function xLength(text) {
  return String(text).replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length
}
const fullText = (post) => (post.link && !post.text.includes(post.link) ? `${post.text}\n\n${post.link}` : post.text)

let cachedMe = null

export default {
  id: 'x',
  name: 'X',
  env: ['X_API_KEY', 'X_API_SECRET', 'X_ACCESS_TOKEN', 'X_ACCESS_TOKEN_SECRET'],
  optionalEnv: [],
  limit: 280,
  supports: { text: true, link: true, image: false, video: false },
  ready: () => Object.values(keys()).every(Boolean),
  costNote: 'X charges for every call: about $0.015 a post ($0.20 with a link) and $0.01 to check the account.',

  problems(post) {
    const p = []
    const text = fullText(post)
    if (!text.trim()) p.push('X needs some text.')
    if (xLength(text) > 280) p.push(`X allows 280 characters (this has ${xLength(text)}, links count as 23). Shorten it or leave X out.`)
    return p
  },

  warnings(post) {
    return post.imageUrl || post.videoUrl ? ['Images and videos are not attached on X in this copy yet; the text is posted on its own.'] : []
  },

  // Checking costs money on X, so the answer is kept until the server restarts
  async whoami() {
    if (cachedMe) return cachedMe
    const { data } = await signed('GET', 'https://api.x.com/2/users/me')
    cachedMe = { id: data.data.id, name: `@${data.data.username}`, url: `https://x.com/${data.data.username}` }
    return cachedMe
  },

  describe(post) {
    return { endpoint: 'POST https://api.x.com/2/tweets', body: { text: fullText(post) } }
  },

  async publish(post) {
    const { data } = await signed('POST', 'https://api.x.com/2/tweets', { json: { text: fullText(post) }, creates: true })
    const id = data?.data?.id
    return { id, url: cachedMe ? `${cachedMe.url}/status/${id}` : `https://x.com/i/web/status/${id}` }
  },
}
