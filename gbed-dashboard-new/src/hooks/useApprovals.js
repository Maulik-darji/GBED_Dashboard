import { useMemo } from 'react'
import { companyById } from '../config/companies'
import { notifications as samples } from '../data/notifications'
import { authorFor, isWaiting, slugFor, waitedDays } from '../services/postInsights'
import { approverOf, useApprovalStore } from '../store/approvalStore'
import { useAuthStore } from '../store/authStore'
import { useDirectoryStore } from '../store/directoryStore'
import { addDays, timeAgo, todayISO } from '../utils/date'
import { useAllPosts } from './useCompanyPosts'

// Who may approve a post: its company's approver, or any admin (as an override)
export function useCanApprove() {
  const user = useAuthStore((s) => s.user)
  const approverFor = useApprovalStore((s) => s.approverFor)
  return (post) => Boolean(user) && (user.email === approverFor(post.company) || user.role === 'admin')
}

// Posts waiting for the signed-in user's approval, oldest first, across all companies
export function useApprovalQueue() {
  const user = useAuthStore((s) => s.user)
  const approvers = useApprovalStore((s) => s.approvers)
  const people = useDirectoryStore((s) => s.people)
  const all = useAllPosts()
  return useMemo(
    () => all
      .filter((p) => isWaiting(p) && approverOf(approvers, p.company, people) === user?.email)
      .map((p) => ({ ...p, author: authorFor(p), waited: waitedDays(p) }))
      .sort((a, b) => b.waited - a.waited || a.date.localeCompare(b.date)),
    [all, approvers, people, user],
  )
}

export const postLink = (post) => `/posts/${slugFor(post.status)}/${post.id}`

// The bell: approval requests for me, decisions on my posts, reminders, then the sample feed
export function useNotifications() {
  const user = useAuthStore((s) => s.user)
  const { events, read } = useApprovalStore()
  const queue = useApprovalQueue()
  const all = useAllPosts()

  return useMemo(() => {
    // Sample requests have no send time: say they came in at 9:00 that many days ago
    const ago = (days) => `${addDays(todayISO(), -days)}T09:00:00`
    const requests = queue.map((p) => {
      const at = p.decision?.at || ago(p.waited)
      return {
        id: `review-${p.id}-${p.decision?.at || 'sample'}`, kind: 'request', at, company: p.company, to: postLink(p),
        title: p.decision?.resubmitted
          ? `${p.author.name} made the changes and resent “${p.title}”${p.decision.note ? `: ${p.decision.note}` : ''}`
          : `${p.author.name} sent “${p.title}” for your approval`,
        sub: companyById[p.company]?.name,
      }
    })
    const mine = events
      .filter((e) => e.to === user?.email)
      .map((e) => {
        const post = all.find((p) => p.id === e.postId)
        return { id: e.id, kind: e.kind, at: e.at, company: e.company, to: post ? postLink(post) : null, title: e.title, sub: companyById[e.company]?.name }
      })
    const live = [...requests, ...mine].sort((a, b) => b.at.localeCompare(a.at))
    const feed = samples
      .filter((n) => !/waiting for your review/.test(n.title)) // replaced by the real requests above
      .map((n, i) => ({ id: `sample-${i}`, kind: 'sample', title: n.title, time: n.time, sampleUnread: n.unread }))

    return [...live, ...feed].map((n) => ({
      ...n,
      time: n.time || timeAgo(n.at),
      unread: !read.includes(n.id) && (n.kind === 'sample' ? n.sampleUnread : true),
    }))
  }, [queue, events, read, user, all])
}
