import clsx from 'clsx'
import { CheckCircle2, ClipboardCheck, Clock, MessageSquareText, Send, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FeedbackDialog, RejectDialog } from '../components/posts/ApprovalPanel'
import PostCover from '../components/posts/PostCover'
import { Card } from '../components/ui/Card'
import { ChannelChip, StatusBadge } from '../components/ui/Chip'
import PageHeader from '../components/ui/PageHeader'
import { companyById, groupCompanies } from '../config/companies'
import { useDirectoryStore } from '../store/directoryStore'
import { postLink, useApprovalQueue } from '../hooks/useApprovals'
import { useAllPosts } from '../hooks/useCompanyPosts'
import { authorFor, isWaiting, statusLabel } from '../services/postInsights'
import { useApprovalStore } from '../store/approvalStore'
import { useAuthStore } from '../store/authStore'
import { useCompanyStore } from '../store/companyStore'
import { dayLabel, timeAgo } from '../utils/date'

function Empty({ text, link }) {
  return (
    <Card className="flex flex-col items-center py-10 text-center">
      <ClipboardCheck size={30} className="text-muted" />
      <p className="mt-3 text-sm text-muted">{text}</p>
      {link}
    </Card>
  )
}

// Posts already decided: approved (now scheduled) or sent back to draft
function Decisions({ list, empty, open }) {
  if (!list.length) return <Empty text={empty} link={<Link to="/posts/scheduled" className="mt-2 text-sm font-bold text-brand hover:underline">See all scheduled posts →</Link>} />
  return (
    <Card className="divide-y divide-line p-0">
      {list.map((p) => {
        const back = p.decision.status === 'Draft'
        return (
          <Link key={p.id} to={postLink(p)} onClick={() => open(p)} className="flex items-center gap-4 px-4 py-3 text-sm hover:bg-hover">
            <span className="w-20 shrink-0 overflow-hidden rounded-lg"><PostCover post={p} className="aspect-[4/3]" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{p.title}</span>
              <span className="block text-xs text-muted">{authorFor(p).name} · {companyById[p.company]?.name} · {back ? `“${p.decision.reason}”` : `goes out ${dayLabel(p.date)} at ${p.time}`}</span>
            </span>
            <span className={clsx('flex shrink-0 items-center gap-1 text-xs font-bold', back ? 'text-danger' : 'text-good')}>
              {back ? <XCircle size={14} /> : <CheckCircle2 size={14} />} {back ? 'Sent back' : 'Approved'} · {timeAgo(p.decision.at)}
            </span>
            <StatusBadge status={statusLabel(p)} />
          </Link>
        )
      })}
    </Card>
  )
}

// Everything waiting for the signed-in user's approval, across all group companies,
// plus what they decided recently and the posts they themselves sent for approval.
export default function Approvals() {
  const user = useAuthStore((s) => s.user)
  const { approve, approverFor, changes } = useApprovalStore()
  const users = useDirectoryStore((s) => s.people)
  const setCompany = useCompanyStore((s) => s.setCompany)
  const queue = useApprovalQueue()
  const all = useAllPosts()
  const [rejecting, setRejecting] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const threads = useApprovalStore((st) => st.threads)
  const [done, setDone] = useState('')

  const myCompanies = groupCompanies.filter((c) => approverFor(c.id) === user.email).map((c) => c.name)
  const decided = useMemo(
    () => all.filter((p) => changes[p.id]?.by === user.email && !changes[p.id].submitted).sort((a, b) => b.decision.at.localeCompare(a.decision.at)),
    [all, changes, user],
  )
  const approved = decided.filter((p) => p.decision.status !== 'Draft')
  const sentBack = decided.filter((p) => p.decision.status === 'Draft')
  const sent = useMemo(() => all.filter((p) => isWaiting(p) && authorFor(p).email === user.email), [all, user])

  const [params, setParams] = useSearchParams()
  const tabs = [
    { id: 'waiting', label: 'Waiting', icon: Clock, count: queue.length, hide: !myCompanies.length },
    { id: 'approved', label: 'Approved', icon: CheckCircle2, count: approved.length },
    { id: 'sent-back', label: 'Changes requested', icon: XCircle, count: sentBack.length },
    { id: 'mine', label: 'Sent by me', icon: Send, count: sent.length },
  ].filter((t) => !t.hide)
  const tab = tabs.find((t) => t.id === params.get('tab'))?.id || tabs[0].id
  const setTab = (id) => setParams(id === tabs[0].id ? {} : { tab: id })

  const open = (p) => setCompany(p.company)
  const doApprove = (p) => { approve(p, user, authorFor(p)); setDone(`Approved “${p.title}”. ${authorFor(p).name} has been told.`) }

  return (
    <>
      <PageHeader
        title="Post"
        strong="approvals"
        subtitle={myCompanies.length
          ? `You approve posts for ${myCompanies.length === 1 ? myCompanies[0] : `${myCompanies.length} group companies`}. Change approvers in Settings.`
          : 'You are not an approver for any company. Track the posts you sent for approval here.'}
      />
      <div className="space-y-6 px-4 pb-10 md:px-8 pt-6">
        {done && <p className="anim-fade flex items-center gap-2 rounded-ui bg-good/10 px-4 py-2.5 text-sm font-semibold text-good"><CheckCircle2 size={16} /> <span className="flex-1">{done}</span>
          {!done.startsWith('Feedback') && <button type="button" onClick={() => { setTab(done.startsWith('Approved') ? 'approved' : 'sent-back'); setDone('') }} className="shrink-0 underline-offset-2 hover:underline">
            View {done.startsWith('Approved') ? 'approved' : 'changes requested'} →
          </button>}</p>}

        <nav className="flex gap-1 overflow-x-auto border-b border-line" aria-label="Approval lists">
          {tabs.map(({ id, label, icon: Icon, count }) => (
            <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
              className={clsx('-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition',
                tab === id ? 'border-brand text-text' : 'border-transparent text-muted hover:text-text')}>
              <Icon size={15} /> {label}
              <span className={clsx('rounded-full px-1.5 text-[11px] font-bold', tab === id ? 'bg-brand text-on-brand' : 'bg-hover')}>{count}</span>
            </button>
          ))}
        </nav>

        {tab === 'waiting' && (
          <section>
            {queue.length === 0 ? (
              <Card className="flex flex-col items-center py-10 text-center">
                <ClipboardCheck size={32} className="text-good" />
                <p className="mt-3 font-bold">All caught up</p>
                <p className="text-sm text-muted">New requests show up here and in the bell.</p>
              </Card>
            ) : (
              <div className="anim-stagger space-y-3">
                {queue.map((p) => (
                  <Card key={p.id} className="flex flex-col gap-4 p-4 md:flex-row md:items-center">
                    <Link to={postLink(p)} onClick={() => open(p)} className="shrink-0 overflow-hidden rounded-ui md:w-32">
                      <PostCover post={p} className="aspect-[4/3]" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link to={postLink(p)} onClick={() => open(p)} className="font-bold hover:text-brand">{p.title}</Link>
                      <p className="mt-0.5 text-xs text-muted">
                        {p.author.name} · {companyById[p.company]?.name} · goes out {dayLabel(p.date)} at {p.time}
                      </p>
                      {(() => {
                        const last = threads[p.id]?.filter((t) => t.text && t.kind !== 'rescheduled').at(-1)
                        return last && (
                          <p className="mt-1.5 line-clamp-1 text-xs"><MessageSquareText size={12} className="mr-1 inline text-muted" /><b>{last.byName}:</b> {last.text}</p>
                        )
                      })()}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {p.channels.map((c) => <ChannelChip key={c} id={c} />)}
                        <span className={clsx('ml-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold', p.waited >= 3 ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn')}>
                          {p.waited ? `Waiting ${p.waited} day${p.waited === 1 ? '' : 's'}` : 'Sent today'}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:shrink-0">
                      <button type="button" onClick={() => setFeedback(p)} title="Add feedback without sending it back"
                        className="flex items-center gap-1.5 rounded-ui border border-line px-4 py-2 text-sm font-bold transition hover:border-brand">
                        <MessageSquareText size={15} /> Feedback
                        {threads[p.id]?.some((t) => t.kind === 'feedback') && (
                          <span className="rounded-full bg-hover px-1.5 text-[11px]">{threads[p.id].filter((t) => t.kind === 'feedback').length}</span>
                        )}
                      </button>
                      <button type="button" onClick={() => doApprove(p)} className="flex items-center gap-1.5 rounded-ui bg-good px-4 py-2 text-sm font-bold text-white hover:opacity-90">
                        <CheckCircle2 size={15} /> Approve
                      </button>
                      <button type="button" onClick={() => setRejecting(p)} className="flex items-center gap-1.5 rounded-ui border border-danger/50 px-4 py-2 text-sm font-bold text-danger hover:bg-danger/10">
                        <XCircle size={15} /> Request changes
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'mine' && (
          <section>
            {sent.length === 0 ? <Empty text="You have no posts waiting for approval." /> : <Card className="divide-y divide-line p-0">
              {sent.map((p) => (
                <Link key={p.id} to={postLink(p)} onClick={() => open(p)} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-hover">
                  <span className="flex-1 font-semibold">{p.title}</span>
                  <span className="text-xs text-muted">Approver: {users.find((u) => u.email === approverFor(p.company))?.name}</span>
                  <StatusBadge status={statusLabel(p)} />
                </Link>
              ))}
            </Card>}
          </section>
        )}

        {tab === 'approved' && <Decisions list={approved} empty="Posts you approve show up here." open={open} />}
        {tab === 'sent-back' && <Decisions list={sentBack} empty="Posts you send back for changes show up here." open={open} />}
      </div>
      {feedback && <FeedbackDialog post={feedback} onClose={() => setFeedback(null)} onDone={() => setDone(`Feedback sent to ${authorFor(feedback).name} on “${feedback.title}”.`)} />}
      {rejecting && <RejectDialog post={rejecting} onClose={() => setRejecting(null)} onDone={() => setDone(`Asked for changes on “${rejecting.title}”. ${authorFor(rejecting).name} has been told.`)} />}
    </>
  )
}
