// Facebook Page and Instagram, both through Meta's Graph API.
//
// What you need (your app can stay in Development mode while you are its admin):
//   1. developers.facebook.com → My Apps → Create app → "Other" → "Business".
//   2. Add the use case / products for Pages and Instagram.
//   3. Graph API Explorer (developers.facebook.com/tools/explorer): pick the
//      app, add permissions pages_show_list, pages_read_engagement,
//      pages_manage_posts, instagram_basic, instagram_content_publish,
//      business_management → Generate Access Token → sign in.
//   4. Still in the Explorer, GET me/accounts → copy your Page's "id" into
//      META_PAGE_ID and its "access_token" into META_PAGE_ACCESS_TOKEN.
//      (Swap the short token for a long-lived one first with the Access Token
//      Debugger → "Extend Access Token": the Page token you then get from
//      me/accounts does not expire.)
//   5. Instagram: your Instagram must be a Business or Creator account linked
//      to that Page. GET <page id>?fields=instagram_business_account → put
//      that id in IG_USER_ID. It uses the same Page token.
// META_GRAPH_VERSION pins the API version (default below).
//
// Docs: developers.facebook.com/docs/pages-api/posts,
//       developers.facebook.com/docs/instagram-platform/content-publishing

import { PublishError, publicUrl, request, sleep } from './net.js'

const VERSION = () => process.env.META_GRAPH_VERSION?.trim() || 'v24.0'
const graph = (path) => `https://graph.facebook.com/${VERSION()}/${path}`
const pageId = () => process.env.META_PAGE_ID?.trim() || ''
const pageToken = () => process.env.META_PAGE_ACCESS_TOKEN?.trim() || ''
const igId = () => process.env.IG_USER_ID?.trim() || ''

const withLink = (post) => (post.link && !post.text.includes(post.link) ? `${post.text}\n\n${post.link}` : post.text)

export const facebook = {
  id: 'facebook',
  name: 'Facebook Page',
  env: ['META_PAGE_ID', 'META_PAGE_ACCESS_TOKEN'],
  optionalEnv: ['META_GRAPH_VERSION'],
  limit: 63206,
  supports: { text: true, link: true, image: true, video: true },
  ready: () => Boolean(pageId() && pageToken()),

  problems(post) {
    const p = []
    if (!post.text.trim() && !post.imageUrl && !post.videoUrl) p.push('Facebook needs text, an image or a video.')
    if (post.text.length > 63206) p.push('Facebook allows 63,206 characters.')
    return p
  },

  async whoami() {
    const { data } = await request('Facebook', `${graph(pageId())}?fields=id,name,link&access_token=${encodeURIComponent(pageToken())}`)
    return { id: data.id, name: data.name, url: data.link || `https://www.facebook.com/${data.id}` }
  },

  describe(post) {
    if (post.videoUrl) return { endpoint: `POST graph.facebook.com/${VERSION()}/<page>/videos`, body: { file_url: post.videoUrl, description: post.text } }
    if (post.imageUrl) return { endpoint: `POST graph.facebook.com/${VERSION()}/<page>/photos`, body: { url: post.imageUrl, caption: withLink(post) } }
    return { endpoint: `POST graph.facebook.com/${VERSION()}/<page>/feed`, body: { message: post.text, link: post.link || undefined } }
  },

  async publish(post) {
    const access_token = pageToken()
    if (post.videoUrl) {
      publicUrl(post.videoUrl, 'video link')
      const { data } = await request('Facebook', `https://graph-video.facebook.com/${VERSION()}/${pageId()}/videos`, {
        method: 'POST', form: { file_url: post.videoUrl, description: withLink(post), title: post.title, access_token }, timeoutMs: 120000, creates: true,
      })
      return { id: data.id, url: `https://www.facebook.com/${data.id}` }
    }
    if (post.imageUrl) {
      publicUrl(post.imageUrl, 'image link')
      const { data } = await request('Facebook', graph(`${pageId()}/photos`), { method: 'POST', form: { url: post.imageUrl, caption: withLink(post), access_token }, timeoutMs: 60000, creates: true })
      const id = data.post_id || data.id
      return { id, url: `https://www.facebook.com/${id}` }
    }
    if (post.link) publicUrl(post.link)
    const { data } = await request('Facebook', graph(`${pageId()}/feed`), { method: 'POST', form: { message: post.text, link: post.link, access_token }, creates: true })
    return { id: data.id, url: `https://www.facebook.com/${data.id}` }
  },
}

// Instagram makes a "container" first, waits until it is ready, then publishes it.
async function waitForContainer(id, seconds) {
  for (let i = 0; i < seconds / 3; i++) {
    const { data } = await request('Instagram', `${graph(id)}?fields=status_code,status&access_token=${encodeURIComponent(pageToken())}`)
    if (data.status_code === 'FINISHED') return
    if (data.status_code === 'ERROR' || data.status_code === 'EXPIRED') throw new PublishError(`Instagram could not process the media: ${data.status || data.status_code}`)
    await sleep(3000)
  }
  throw new PublishError('Instagram is still processing the media. Try "Retry" in a few minutes.', { retry: true })
}

export const instagram = {
  id: 'instagram',
  name: 'Instagram',
  env: ['IG_USER_ID', 'META_PAGE_ACCESS_TOKEN'],
  optionalEnv: ['META_GRAPH_VERSION'],
  limit: 2200,
  supports: { text: false, link: false, image: true, video: true },
  ready: () => Boolean(igId() && pageToken()),

  problems(post) {
    const p = []
    if (!post.imageUrl && !post.videoUrl) p.push('Instagram needs an image or a video (a public https:// link). Text-only posts are not possible.')
    if (post.text.length > 2200) p.push(`Instagram captions allow 2,200 characters (this has ${post.text.length}).`)
    if ((post.text.match(/#[\p{L}\p{N}_]+/gu) || []).length > 30) p.push('Instagram allows at most 30 hashtags.')
    return p
  },

  warnings(post) {
    return post.link && !post.text.includes(post.link) ? ['Instagram has no place for the link, so it is left out there.'] : []
  },

  async whoami() {
    const { data } = await request('Instagram', `${graph(igId())}?fields=id,username&access_token=${encodeURIComponent(pageToken())}`)
    return { id: data.id, name: `@${data.username}`, url: `https://www.instagram.com/${data.username}/` }
  },

  describe(post) {
    return {
      endpoint: `POST graph.facebook.com/${VERSION()}/<ig user>/media, then /media_publish`,
      body: post.videoUrl ? { media_type: 'REELS', video_url: post.videoUrl, caption: post.text } : { image_url: post.imageUrl, caption: post.text },
    }
  },

  async publish(post) {
    const access_token = pageToken()
    const media = post.videoUrl
      ? { media_type: 'REELS', video_url: publicUrl(post.videoUrl, 'video link').toString() }
      : { image_url: publicUrl(post.imageUrl, 'image link').toString() }
    const { data: container } = await request('Instagram', graph(`${igId()}/media`), { method: 'POST', form: { ...media, caption: post.text, access_token }, timeoutMs: 60000 })
    await waitForContainer(container.id, post.videoUrl ? 180 : 30)
    const { data } = await request('Instagram', graph(`${igId()}/media_publish`), { method: 'POST', form: { creation_id: container.id, access_token }, creates: true })
    const { data: info } = await request('Instagram', `${graph(data.id)}?fields=permalink&access_token=${encodeURIComponent(access_token)}`).catch(() => ({ data: {} }))
    return { id: data.id, url: info?.permalink || 'https://www.instagram.com/' }
  },
}
