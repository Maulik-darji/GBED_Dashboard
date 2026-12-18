// YouTube: uploads a video to your channel with the YouTube Data API.
//
// What you need (free; each upload uses 1,600 of the 10,000 daily quota units,
// so about 6 uploads a day):
//   1. console.cloud.google.com → new project → APIs & Services → Library →
//      enable "YouTube Data API v3".
//   2. OAuth consent screen: External, add yourself as a test user.
//   3. Credentials → Create credentials → OAuth client ID → Web application,
//      redirect URI https://developers.google.com/oauthplayground
//      → GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
//   4. developers.google.com/oauthplayground → gear icon → "Use your own OAuth
//      credentials" → paste both → scopes
//      https://www.googleapis.com/auth/youtube.upload and
//      https://www.googleapis.com/auth/youtube.readonly → Authorize → Exchange
//      → copy the refresh token into YOUTUBE_REFRESH_TOKEN.
//      (While the consent screen is in "Testing", Google ends refresh tokens
//      after 7 days; publish the consent screen to keep it.)
// YOUTUBE_PRIVACY: private (default), unlisted or public. Google keeps videos
// from apps it has not audited private, whatever you choose.
//
// Docs: developers.google.com/youtube/v3/guides/uploading_a_video

import { PublishError, download, request } from './net.js'

const env = (k) => process.env[k]?.trim() || ''
const PRIVACY = ['private', 'unlisted', 'public']

let cached = { token: '', until: 0 }
async function accessToken() {
  if (cached.token && Date.now() < cached.until) return cached.token
  const { data } = await request('YouTube (Google sign-in)', 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    form: { grant_type: 'refresh_token', refresh_token: env('YOUTUBE_REFRESH_TOKEN'), client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET') },
  })
  cached = { token: data.access_token, until: Date.now() + (Number(data.expires_in || 3600) - 60) * 1000 }
  return cached.token
}

const titleOf = (post) => (post.title || post.text.split('\n')[0] || 'Video').replace(/[<>]/g, '').slice(0, 100)
const privacy = () => (PRIVACY.includes(env('YOUTUBE_PRIVACY')) ? env('YOUTUBE_PRIVACY') : 'private')

export default {
  id: 'youtube',
  name: 'YouTube',
  env: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'YOUTUBE_REFRESH_TOKEN'],
  optionalEnv: ['YOUTUBE_PRIVACY'],
  limit: 5000,
  supports: { text: false, link: true, image: false, video: true },
  ready: () => Boolean(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET') && env('YOUTUBE_REFRESH_TOKEN')),
  costNote: 'Free. Each upload uses 1,600 of the 10,000 daily quota units (about 6 uploads a day).',

  problems(post) {
    const p = []
    if (!post.videoUrl) p.push('YouTube needs a video (a public https:// link to an .mp4 or .mov file).')
    if (post.text.length > 5000) p.push('YouTube descriptions allow 5,000 characters.')
    return p
  },

  warnings() {
    return [`The video is uploaded as ${privacy()}.`]
  },

  async whoami() {
    const { data } = await request('YouTube', 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: `Bearer ${await accessToken()}` } })
    const ch = data?.items?.[0]
    if (!ch) throw new PublishError('This Google account has no YouTube channel yet.')
    return { id: ch.id, name: ch.snippet?.title || 'Your channel', url: `https://www.youtube.com/channel/${ch.id}` }
  },

  describe(post) {
    return {
      endpoint: 'POST https://www.googleapis.com/upload/youtube/v3/videos (resumable upload)',
      body: { snippet: { title: titleOf(post), description: post.link ? `${post.text}\n\n${post.link}` : post.text }, status: { privacyStatus: privacy() }, video: post.videoUrl },
    }
  },

  async publish(post) {
    const { bytes, type } = await download('YouTube', post.videoUrl, { maxBytes: 300e6, kind: 'video' })
    const token = await accessToken()
    const meta = {
      snippet: { title: titleOf(post), description: (post.link ? `${post.text}\n\n${post.link}` : post.text).replace(/[<>]/g, ''), categoryId: '22' },
      status: { privacyStatus: privacy(), selfDeclaredMadeForKids: false },
    }
    const start = await request('YouTube', 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(bytes.length) },
      json: meta,
    })
    const location = start.headers.get('location')
    if (!location) throw new PublishError('YouTube did not give an upload address.')
    const { data } = await request('YouTube', location, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': type }, body: bytes, timeoutMs: 10 * 60000, creates: true })
    return { id: data.id, url: `https://youtu.be/${data.id}` }
  },
}
