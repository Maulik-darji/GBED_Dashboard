// Posting text to LinkedIn with the Posts API, using LINKEDIN_ACCESS_TOKEN
// (scopes openid, profile, w_member_social; the token lasts 60 days). It posts
// to that person's profile, or to LINKEDIN_AUTHOR_URN if set (an organization
// page needs w_organization_social, which LinkedIn reviews).
// PUBLISH_DRY_RUN=true does everything except send the post.
// Docs: learn.microsoft.com/linkedin/marketing/community-management/shares/posts-api
import { HttpError } from './http.js'

const env = (k) => process.env[k]?.trim() || ''
const token = () => env('LINKEDIN_ACCESS_TOKEN')
export const linkedinReady = () => Boolean(token())
export const dryRun = () => env('PUBLISH_DRY_RUN') === 'true'

// LinkedIn's "little text" format: these characters must be escaped or the post
// is cut short. Hashtags become LinkedIn hashtag links (not a # inside a web address).
const RESERVED = /[\\|{}@[\]()<>#*_~]/g
export const toLittleText = (text) =>
  String(text).split(/((?<![\p{L}\p{N}_/&?=.:#-])#[\p{L}\p{N}_]+)/u)
    .map((part, i) => (i % 2 === 1 ? `{hashtag|\\#|${part.slice(1)}}` : part.replace(RESERVED, (c) => `\\${c}`)))
    .join('')

const unsure = () => Object.assign(new HttpError(504, 'LinkedIn did not answer, so the post may be live. Check LinkedIn before posting it again.'), { uncertain: true })

async function request(url, options = {}, { uncertain = false } = {}) {
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(8000) })
  } catch {
    // uncertain: LinkedIn may have done it even though no answer came back
    throw uncertain
      ? unsure()
      : new HttpError(502, 'LinkedIn did not answer. Try again.')
  }
}

const refused = (status) =>
  new HttpError(502, status === 401 ? 'The LinkedIn connection has expired. Put a new LINKEDIN_ACCESS_TOKEN in the settings.' : `LinkedIn refused the request (${status}).`)

/** Whose LinkedIn the post will appear on. */
export async function linkedinAuthor() {
  if (env('LINKEDIN_AUTHOR_URN')) return { id: env('LINKEDIN_AUTHOR_URN'), name: env('LINKEDIN_AUTHOR_URN') }
  const res = await request('https://api.linkedin.com/v2/userinfo', { headers: { Authorization: `Bearer ${token()}` } })
  if (!res.ok) throw refused(res.status)
  const me = await res.json()
  return { id: `urn:li:person:${me.sub}`, name: me.name || 'Your profile', picture: me.picture || '' }
}

// Versions are YYYYMM and each works for about a year: start a month back
function versions() {
  if (env('LINKEDIN_VERSION')) return [env('LINKEDIN_VERSION')]
  const d = new Date()
  return [1, 2, 3, 4, 5, 6].map((back) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1)).toISOString().slice(0, 7).replace('-', ''))
}

/** Publish `text`. @returns {Promise<{ url: string }>} */
export async function publishToLinkedIn(text) {
  const author = (await linkedinAuthor()).id
  let status = 0
  for (const version of versions()) {
    const res = await request('https://api.linkedin.com/rest/posts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json', 'LinkedIn-Version': version, 'X-Restli-Protocol-Version': '2.0.0' },
      body: JSON.stringify({
        author,
        commentary: toLittleText(text),
        visibility: env('LINKEDIN_VISIBILITY').toUpperCase() === 'CONNECTIONS' ? 'CONNECTIONS' : 'PUBLIC',
        distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
      }),
    }, { uncertain: true })
    if (res.ok) {
      const id = res.headers.get('x-restli-id')
      return { url: id ? `https://www.linkedin.com/feed/update/${id}/` : 'https://www.linkedin.com/in/me/recent-activity/all/' }
    }
    status = res.status
    if (status >= 500) throw unsure() // it broke half way: the post may be live
    if (status !== 426) break // 426 = that API version is retired: try an older one
  }
  throw refused(status)
}

/** Delete a post from LinkedIn. One that is already gone is fine. */
export async function deleteFromLinkedIn(urn) {
  let status = 0
  for (const version of versions()) {
    const res = await request(`https://api.linkedin.com/rest/posts/${encodeURIComponent(urn)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token()}`, 'LinkedIn-Version': version, 'X-Restli-Protocol-Version': '2.0.0', 'X-RestLi-Method': 'DELETE' },
    })
    if (res.ok || res.status === 404) return
    status = res.status
    if (status !== 426) break
  }
  throw refused(status)
}
