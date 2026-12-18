import clsx from 'clsx'
import { PanelLeftClose, SquarePen, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { groupChats } from '../../services/chatHistory'

function Content({ chats, currentId, busy, onOpen, onNew, onDelete, onHide }) {
  return (
    <>
      <div className="flex items-center gap-1 p-3">
        <button type="button" onClick={onNew} disabled={busy} className="flex flex-1 items-center gap-2.5 rounded-ui px-3 py-2 text-sm font-semibold hover:bg-hover disabled:opacity-40"><SquarePen size={16} /> New chat</button>
        <button type="button" onClick={onHide} aria-label="Hide chat history" title="Hide chat history" className="rounded-lg p-2 text-muted hover:bg-hover hover:text-text"><PanelLeftClose size={17} /></button>
      </div>
      <nav aria-label="Past chats" className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-y-none px-3 pb-4">
        {!chats.length && <p className="px-3 py-2 text-xs text-muted">Your chats for this company will show up here.</p>}
        {groupChats(chats).map((g) => (
          <section key={g.label}>
            <h3 className="px-3 pb-1 text-xs font-semibold text-muted">{g.label}</h3>
            <ul>
              {g.chats.map((c) => (
                <li key={c.id} className={clsx('group flex items-center rounded-ui', c.id === currentId ? 'bg-hover' : 'hover:bg-hover/60')}>
                  <button type="button" onClick={() => onOpen(c)} disabled={busy} title={c.title} aria-current={c.id === currentId ? 'true' : undefined} className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm disabled:opacity-50">{c.title}</button>
                  {/* Always visible on touch screens, which have no hover */}
                  <button type="button" onClick={() => onDelete(c)} disabled={busy} aria-label={`Delete chat “${c.title}”`} title="Delete chat"
                    className="mr-1 rounded-lg p-1.5 text-muted hover:text-danger focus-visible:opacity-100 group-hover:opacity-100 xl:opacity-0"><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </>
  )
}

// Past chats of AI Poster: a second sidebar on wide screens, a drawer on others.
//   docked   shown as the sidebar (wide screens)
//   drawer   open as a drawer (smaller screens)
export default function ChatHistory({ docked, drawer, onHide, ...rest }) {
  useEffect(() => {
    if (!drawer) return undefined
    const onKey = (e) => e.key === 'Escape' && onHide()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawer, onHide])

  return (
    <>
      {docked && <aside aria-label="Chat history" className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-sidebar xl:flex"><Content {...rest} onHide={onHide} /></aside>}
      {drawer && createPortal(
        <div className="anim-fade fixed inset-0 z-50 bg-black/40 xl:hidden" onMouseDown={onHide}>
          <aside role="dialog" aria-modal="true" aria-label="Chat history" onMouseDown={(e) => e.stopPropagation()} className="flex h-full w-72 max-w-[85vw] flex-col bg-sidebar shadow-2xl"><Content {...rest} onHide={onHide} /></aside>
        </div>,
        document.body,
      )}
    </>
  )
}
