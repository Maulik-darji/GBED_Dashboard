import { create } from 'zustand'
import { groupCompanies } from '../config/companies'
import { toISODate } from '../utils/date'
import { people } from './directoryStore'

// Post approvals:
// - approvers: who approves each group company's posts
// - changes:   decisions taken here (they change a post's status, or mark a draft as sent for approval)
// - threads:   feedback and history on each post (approver notes, "what I changed" replies)
// - schedules: posting date / time changed while reviewing
// - events:    notifications those actions send to one person
// Saved in this browser for the demo; with a backend these move to the database.
const KEY = 'gbed-personal-approvals'
const DEFAULT_APPROVER = 'admin@gmail.com' // Shreyash Sir
const defaults = () => ({ approvers: Object.fromEntries(groupCompanies.map((c) => [c.id, DEFAULT_APPROVER])), changes: {}, threads: {}, schedules: {}, events: [], read: [] })

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {}
    const d = defaults()
    return { ...d, ...saved, approvers: { ...d.approvers, ...saved.approvers } }
  } catch {
    return defaults()
  }
}

/** Who approves a company's posts: the person picked in Settings, or an admin when that person can't sign in (any more). */
export function approverOf(approvers, company, list) {
  const saved = approvers[company || 'pil'] || DEFAULT_APPROVER
  return list.some((u) => u.email === saved) ? saved : list.find((u) => u.role === 'admin')?.email || saved
}

const now = () => new Date().toISOString()
let seq = 0
const uid = (p) => `${p}-${Date.now()}-${seq++}`

export const useApprovalStore = create((set, get) => {
  const save = (patch) => {
    const { approvers, changes, threads, schedules, events, read } = { ...get(), ...patch }
    localStorage.setItem(KEY, JSON.stringify({ approvers, changes, threads, schedules, events: events.slice(0, 150), read }))
    set(patch)
  }
  const notify = (post, to, kind, title, events = get().events) =>
    to ? [{ id: uid('ev'), at: now(), postId: post.id, company: post.company || 'pil', to, kind, title }, ...events] : events
  const note = (post, by, kind, text, threads = get().threads) =>
    ({ ...threads, [post.id]: [...(threads[post.id] || []), { id: uid('fb'), at: now(), by: by.email, byName: by.name, kind, text }] })
  // Change a post's status; who sent it for approval is kept across decisions
  const decide = (post, status, by, extra = {}) => {
    const prev = get().changes[post.id]
    const author = extra.author || prev?.author
    return { ...get().changes, [post.id]: { status, by: by.email, byName: by.name, at: now(), ...extra, ...(author && { author }) } }
  }

  return {
    ...load(),

    approverFor: (company) => approverOf(get().approvers, company, people()),
    setApprover: (company, email) => save({ approvers: { ...get().approvers, [company]: email } }),

    approve: (post, by, author, text = '') => save({
      changes: decide(post, 'Scheduled', by),
      threads: note(post, by, 'approved', text),
      events: notify(post, author.email, 'approved', `${by.name} approved “${post.title}”. It goes out as planned.`),
    }),
    // Send back to Draft with feedback for the writer
    reject: (post, by, author, reason) => save({
      changes: decide(post, 'Draft', by, { reason }),
      threads: note(post, by, 'changes', reason),
      events: notify(post, author.email, 'rejected', `${by.name} asked for changes on “${post.title}”: ${reason}`),
    }),
    // Feedback without changing the status. Tells the other side (writer <-> approver).
    addFeedback: (post, by, text, to) => save({
      threads: note(post, by, 'feedback', text),
      events: notify(post, to, 'feedback', `${by.name} on “${post.title}”: ${text}`),
    }),
    // A draft goes to the approver and stays a draft until approved. After a send-back it is
    // a resubmission, with what changed. (The approver is notified because the draft is waiting.)
    submit: (post, by, text = '') => {
      const resubmitted = Boolean(get().threads[post.id]?.some((t) => t.kind === 'changes'))
      save({
        changes: decide(post, 'Draft', by, { approval: 'waiting', submitted: true, resubmitted, author: by.email, note: text }),
        threads: note(post, by, resubmitted ? 'resubmitted' : 'submitted', text),
      })
    },
    remind: (post, by, approverEmail) =>
      save({ events: notify(post, approverEmail, 'reminder', `${by.name} is waiting for your approval on “${post.title}”`) }),
    reschedule: (post, by, when, to) => save({
      schedules: { ...get().schedules, [post.id]: when },
      threads: note(post, by, 'rescheduled', `${when.date} ${when.time}`),
      events: to ? notify(post, to, 'feedback', `${by.name} moved “${post.title}” to ${when.date} at ${when.time}`) : get().events,
    }),

    // Sent with "Post now": it is live. `live`: { text, channels: [{ id, url }], failed }
    posted: (post, by, live) => {
      const at = new Date()
      const two = (n) => String(n).padStart(2, '0')
      save({
        changes: { ...get().changes, [post.id]: { ...get().changes[post.id], status: 'Published', live } },
        schedules: { ...get().schedules, [post.id]: { date: toISODate(at), time: `${two(at.getHours())}:${two(at.getMinutes())}` } },
        threads: note(post, by, 'posted', ''),
      })
    },

    markRead: (ids) => save({ read: [...new Set([...get().read, ...ids])] }),
    // Undo everything done in the demo (posts go back to their sample status)
    resetDemo: () => save({ changes: {}, threads: {}, schedules: {}, events: [], read: [] }),
  }
})

// Another tab changed it: use its version, so saving here doesn't undo it
globalThis.window?.addEventListener('storage', (e) => e.key === KEY && useApprovalStore.setState(load()))

// Apply decisions and new times taken here on top of the sample posts
export function applyChanges(posts, changes, schedules = {}) {
  return posts.map((p) => {
    const c = changes[p.id]
    const s = schedules[p.id]
    if (!c && !s) return p
    // Saves from before were "In review": that is now a draft sent for approval
    const old = c?.status === 'In review'
    const decided = c && { status: old ? 'Draft' : c.status, approval: old ? 'waiting' : c.approval || null, decision: c }
    return { ...p, ...s, ...decided, ...(c?.author && { author: c.author }), ...(c?.live && { channels: c.live.channels.map((x) => x.id) }) }
  })
}
