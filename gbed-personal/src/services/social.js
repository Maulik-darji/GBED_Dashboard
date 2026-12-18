// Browser side of real posting (personal copy). Every call goes to our own
// server; tokens and API keys never reach the browser.
import { api } from './api'

export const getAccounts = () => api('/social/accounts')
export const checkAccount = (id) => api(`/social/accounts?check=${encodeURIComponent(id)}`)
// "Connect LinkedIn" is a full-page trip to linkedin.com and back, not a fetch
export const linkedInConnectUrl = () => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/api/social/linkedin/connect`
export const disconnectLinkedIn = () => api('/social/linkedin/disconnect', { method: 'POST', body: {} })
export const getPosts = () => api('/social/posts').then((r) => r.posts)
const act = (body) => api('/social/posts', { method: 'POST', body }).then((r) => r.post ?? r.readiness)

export const checkPost = (post) => act({ action: 'check', post })
export const createPost = (post, mode) => act({ action: 'create', mode, post })
// `seen` (post.history.length): the server refuses if the post changed since
export const updatePost = (id, post, seen) => act({ action: 'update', id, post, seen })
export const publishNow = (id, real = false, sure = false) => act({ action: 'publish', id, real, sure })
export const decidePost = (id, action, comment = '', seen) => act({ action, id, comment, seen })
export const runScheduler = () => api('/social/run-due', { method: 'POST', body: {} })
export const writeWithAi = (brief) => api('/ai/draft', { method: 'POST', body: brief })
export const planWithAi = (body) => api('/ai/plan', { method: 'POST', body })

// How each status is shown
export const STATUS = {
  draft: { label: 'Draft', style: 'bg-hover text-muted' },
  waiting: { label: 'Waiting for approval', style: 'bg-warn/15 text-warn' },
  approved: { label: 'Scheduled', style: 'bg-info/15 text-info' },
  publishing: { label: 'Posting…', style: 'bg-info/15 text-info' },
  published: { label: 'Posted', style: 'bg-good/15 text-good' },
  partial: { label: 'Partly posted', style: 'bg-warn/15 text-warn' },
  failed: { label: 'Failed', style: 'bg-danger-bg text-danger' },
  tested: { label: 'Test run passed', style: 'bg-good/15 text-good' },
}
