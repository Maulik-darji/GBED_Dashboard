import clsx from 'clsx'
import { Bell, CheckCircle2, ClipboardCheck, Clock, Info, MessageSquareText, XCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApprovalQueue, useNotifications } from '../../hooks/useApprovals'
import { useApprovalStore } from '../../store/approvalStore'
import { useCompanyStore } from '../../store/companyStore'
import useMenuPlace from '../ui/useMenuPlace'
import usePopover from '../ui/usePopover'

const icons = {
  request: [ClipboardCheck, 'text-warn'],
  reminder: [Clock, 'text-warn'],
  approved: [CheckCircle2, 'text-good'],
  rejected: [XCircle, 'text-danger'],
  feedback: [MessageSquareText, 'text-info'],
  sample: [Info, 'text-muted'],
}

export default function Notifications({ collapsed, onGo }) {
  const { open, toggle, ref, setOpen } = usePopover()
  const place = useMenuPlace(open, ref, 'desktop')
  const close = () => setOpen(false)
  const items = useNotifications()
  const queue = useApprovalQueue()
  const markRead = useApprovalStore((s) => s.markRead)
  const setCompany = useCompanyStore((s) => s.setCompany)
  const navigate = useNavigate()
  const unread = items.filter((i) => i.unread).length

  const go = (n) => {
    markRead([n.id])
    if (!n.to) return
    if (n.company) setCompany(n.company) // the post may belong to another group company
    close()
    onGo?.()
    navigate(n.to)
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={`Notifications${unread ? `, ${unread} new` : ''}`}
        title={collapsed ? 'Notifications' : undefined}
        className={clsx(
          'flex h-10 w-full items-center gap-3 rounded-ui px-3 text-[14.5px] font-medium text-muted transition hover:bg-hover hover:text-text',
          collapsed && 'justify-center px-0',
        )}
      >
        <span className="relative">
          <Bell size={17} />
          {unread > 0 && (
            <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-on-brand ring-2 ring-sidebar">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </span>
        {!collapsed && 'Notifications'}
      </button>

      {open && (
        <div style={place} className="anim-pop z-30 overflow-y-auto rounded-ui border border-line bg-card p-2 shadow-xl lg:w-96">
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <p className="text-sm font-bold">Notifications <span className="ml-1 text-xs font-normal text-muted">{unread} new</span></p>
            {unread > 0 && (
              <button type="button" onClick={() => markRead(items.map((i) => i.id))} className="text-xs font-semibold text-brand hover:underline">
                Mark all read
              </button>
            )}
          </div>

          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => { close(); onGo?.(); navigate('/approvals') }}
              className="mb-1.5 flex w-full items-center gap-2.5 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2.5 text-left transition hover:border-warn"
            >
              <ClipboardCheck size={17} className="shrink-0 text-warn" />
              <span className="flex-1">
                <span className="block text-sm font-bold">{queue.length} post{queue.length === 1 ? '' : 's'} waiting for your approval</span>
                <span className="block text-xs text-muted">Open Content Manager to review them</span>
              </span>
              <span className="text-sm font-bold text-warn">→</span>
            </button>
          )}

          <div className="max-h-96 overflow-y-auto">
            {items.map((n) => {
              const [Icon, tone] = icons[n.kind] || icons.sample
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => go(n)}
                  className={clsx('flex w-full gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-hover', !n.to && 'cursor-default')}
                >
                  <Icon size={16} className={clsx('mt-0.5 shrink-0', tone)} />
                  <span className="min-w-0 flex-1">
                    <span className={clsx('block text-sm', n.unread && 'font-semibold')}>{n.title}</span>
                    <span className="block text-xs text-muted">{n.time}{n.sub && ` · ${n.sub}`}</span>
                  </span>
                  {n.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
