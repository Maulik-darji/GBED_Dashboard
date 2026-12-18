// LinkedIn: posts to your own LinkedIn profile with the Posts API.
//
// Two ways to give it a token (both free, no LinkedIn review):
//   A. "Connect LinkedIn" on the Auto-post page (recommended): set
//      LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET; steps in linkedinAuth.js.
//   B. By hand: linkedin.com/developers/tools/oauth/token-generator → pick the
//      app, tick openid, profile, w_member_social → put the token in
//      LINKEDIN_ACCESS_TOKEN.
// A connected token wins over LINKEDIN_ACCESS_TOKEN. Either lasts 60 days.
// LINKEDIN_VISIBILITY=CONNECTIONS shows posts to your connections only
// (default PUBLIC: anyone on LinkedIn).
// Optional: LINKEDIN_AUTHOR_URN to post as an organization you admin
// (urn:li:organization:123, needs w_organization_social, which LinkedIn reviews).
// LINKEDIN_VERSION (YYYYMM) pins the API version; by default a recent one is used.
//
// Docs: learn.microsoft.com/linkedin/marketing/community-management/shares/posts-api

import { canConnect, connectedToken, connection, connectionInfo, loadConnection } from './linkedinAuth.js'
import { PublishError, download, publicUrl, request, sleep } from './net.js'

const NAME = 'LinkedIn'
const token = () => connectedToken() || process.env.LINKEDIN_ACCESS_TOKEN?.trim() || ''
const visibility = () => (process.env.LINKEDIN_VISIBILITY?.trim().toUpperCase() === 'CONNECTIONS' ? 'CONNECTIONS' : 'PUBLIC')

// LinkedIn's "little text" format: these characters must be escaped or the
// post is cut short. Hashtags become LinkedIn hashtag links (not a # inside a web address).
const RESERVED = /[\\|{}@[\]()<>#*_~]/g
export function toLittleText(text) {
  const parts = String(text).split(/((?<![\p{L}\p{N}_/&?=.:#-])#[\p{L}\p{N}_]+)/u)
  return parts
    .map((part, i) => (i % 2 === 1 ? `{hashtag|\\#|${part.slice(1)}}` : part.replace(RESERVED, (c) => `\\${c}`)))
    .join('')
}

// LinkedIn versions are YYYYMM and each one works for about a year. Start a
// month back and step back if LinkedIn says a version does not exist.
function versions() {
  if (process.env.LINKEDIN_VERSION) return [process.env.LINKEDIN_VERSION.trim()]
  const out = []
  const d = new Date()
  for (let back = 1; back <= 6; back++) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1))
    out.push(`${m.getUTCFullYear()}${String(m.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  return out
}
let goodVersion = ''

async function rest(path, opts = {}) {
  const list = goodVersion ? [goodVersion] : versions()
  let last
  for (const v of list) {
    try {
      const res = await request(NAME, `https://api.linkedin.com/rest/${path}`, {
        ...opts,
        headers: { Authorization: `Bearer ${token()}`, 'LinkedIn-Version': v, 'X-Restli-Protocol-Version': '2.0.0', ...opts.headers },
      })
      goodVersion = v
      return res
    } catch (err) {
      last = err
      if (err.status !== 426 && !/NONEXISTENT_VERSION|version/i.test(err.message)) throw err
    }
  }
  throw last
}

async function me() {
  // The connected profile is known already: no need to ask LinkedIn again
  const c = connection()
  if (c?.sub && connectedToken()) return { id: `urn:li:person:${c.sub}`, name: c.name }
  const { data } = await request(NAME, 'https://api.linkedin.com/v2/userinfo', { headers: { Authorization: `Bearer ${token()}` } })
  if (!data?.sub) throw new PublishError('LinkedIn did not say whose token this is. Make the token with the openid and profile scopes ticked.')
  return { id: `urn:li:person:${data.sub}`, name: data.name || [data.given_name, data.family_name].filter(Boolean).join(' ') || 'Your profile' }
}

async function author() {
  const fixed = process.env.LINKEDIN_AUTHOR_URN?.trim()
  return fixed || (await me()).id
}

async function uploadImage(owner, imageUrl) {
  const { bytes, type } = await download(NAME, imageUrl, { maxBytes: 8e6, kind: 'image' })
  if (!['image/jpeg', 'image/png', 'image/gif'].includes(type)) throw new PublishError(`LinkedIn takes JPG, PNG or GIF images, not ${type}.`)
  const { data } = await rest('images?action=initializeUpload', { method: 'POST', json: { initializeUploadRequest: { owner } } })
  const { uploadUrl, image } = data?.value || {}
  if (!uploadUrl || !image) throw new PublishError('LinkedIn did not give an upload address for the image.')
  await request(NAME, uploadUrl, { method: 'PUT', headers: { Authorization: `Bearer ${token()}`, 'Content-Type': type }, body: bytes, timeoutMs: 60000 })
  // Wait until LinkedIn has processed it (usually a second or two)
  for (let i = 0; i < 10; i++) {
    const { data: img } = await rest(`images/${encodeURIComponent(image)}`).catch(() => ({ data: null }))
    if (img?.status === 'AVAILABLE') break
    if (img?.status === 'PROCESSING_FAILED') throw new PublishError('LinkedIn could not process the image.')
    await sleep(1000)
  }
  return image
}

// A post has either a picture or a link card: next to a picture the link goes in the text
const fullText = (post) => (post.imageUrl && post.link && !post.text.includes(post.link) ? `${post.text}\n\n${post.link}`.trim() : post.text)

export default {
  id: 'linkedin',
  name: NAME,
  env: ['LINKEDIN_ACCESS_TOKEN'],
  optionalEnv: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET', 'LINKEDIN_AUTHOR_URN', 'LINKEDIN_VERSION', 'LINKEDIN_VISIBILITY'],
  limit: 3000,
  supports: { text: true, link: true, image: true, video: false },
  ready: () => Boolean(token()),
  // Read the saved connection before ready()/publish() are used
  prepare: () => loadConnection(),
  // Shown on the Auto-post page instead of "add LINKEDIN_ACCESS_TOKEN"
  notReady: () =>
    connectionInfo().expired ? 'the LinkedIn connection has expired: press Connect LinkedIn again' :
    canConnect() ? 'press Connect LinkedIn' : 'add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET (or LINKEDIN_ACCESS_TOKEN) to .env.local',
  connection: () => connectionInfo(),

  problems(post) {
    const p = []
    if (!post.text.trim()) p.push('LinkedIn needs some text.')
    const { length } = fullText(post)
    if (length > 3000) p.push(`LinkedIn allows 3,000 characters (this has ${length}).`)
    if (post.videoUrl && !post.imageUrl) p.push('Video posts to LinkedIn are not set up in this copy yet: add an image, or leave LinkedIn out.')
    return p
  },

  warnings(post) {
    const info = connectionInfo()
    if (!info.connected || !connectedToken()) return []
    const at = post.scheduledAt ? Date.parse(post.scheduledAt) : Date.now()
    if (at >= Date.parse(info.expiresAt)) return [`The LinkedIn connection runs out on ${info.expiresAt.slice(0, 10)}, before this post goes out. Connect again first.`]
    if (info.daysLeft <= 7) return [`The LinkedIn connection runs out in ${info.daysLeft} day${info.daysLeft === 1 ? '' : 's'}. Press Connect LinkedIn to renew it.`]
    return []
  },

  async whoami() {
    if (process.env.LINKEDIN_AUTHOR_URN) return { id: process.env.LINKEDIN_AUTHOR_URN, name: process.env.LINKEDIN_AUTHOR_URN, url: 'https://www.linkedin.com/' }
    const m = await me()
    return { ...m, url: 'https://www.linkedin.com/in/me/' }
  },

  // What would be sent (dry run). Never includes the token.
  describe(post) {
    return {
      endpoint: 'POST https://api.linkedin.com/rest/posts',
      body: {
        author: '(your profile)',
        commentary: toLittleText(fullText(post)),
        visibility: visibility(),
        ...(post.imageUrl ? { content: { media: { id: '(image uploaded first)' } } } : post.link ? { content: { article: { source: post.link } } } : {}),
      },
    }
  },

  /** Delete a post from LinkedIn. One that is already gone is fine. */
  async remove(urn) {
    try {
      await rest(`posts/${encodeURIComponent(urn)}`, { method: 'DELETE', headers: { 'X-RestLi-Method': 'DELETE' } })
    } catch (err) {
      if (err.status !== 404) throw err
    }
  },

  async publish(post) {
    const owner = await author()
    let content
    if (post.imageUrl) content = { media: { id: await uploadImage(owner, post.imageUrl), ...(post.title && { title: post.title }) } }
    else if (post.link) {
      const u = publicUrl(post.link)
      content = { article: { source: u.toString(), title: post.title || u.hostname } }
    }
    const { headers, data } = await rest('posts', {
      method: 'POST',
      creates: true,
      json: {
        author: owner,
        commentary: toLittleText(fullText(post)),
        visibility: visibility(),
        distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
        ...(content && { content }),
      },
    })
    const id = headers.get('x-restli-id') || data?.id || ''
    return { id, url: id ? `https://www.linkedin.com/feed/update/${id}/` : 'https://www.linkedin.com/in/me/recent-activity/all/' }
  },
}
