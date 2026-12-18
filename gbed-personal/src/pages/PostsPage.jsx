import clsx from 'clsx'
import { Link, Navigate, useParams } from 'react-router-dom'
import PostList from '../components/posts/PostList'
import BackButton from '../components/ui/BackButton'
import Breadcrumbs from '../components/ui/Breadcrumbs'
import { toneVar } from '../components/ui/tones'
import { companyById } from '../config/companies'
import useServerPosts from '../hooks/useServerPosts'
import { postStatuses, statusBySlug } from '../services/postInsights'
import { useCompanyStore } from '../store/companyStore'

// Auto-post drafts and scheduled posts are edited there
const editPages = { queue: '/publisher' }

// The content calendar: one page per status under the same heading.
export default function PostsPage() {
  const { status: slug } = useParams()
  const def = statusBySlug[slug]
  const company = useCompanyStore((s) => s.company)
  const server = useServerPosts(slug)

  // Old links: "In review" posts are now drafts on the Approvals page; "Failed" no longer exists
  if (slug === 'in-review') return <Navigate to="/approvals" replace />
  if (!def) return <Navigate to="/posts/published" replace />
  const status = def.status

  return (
    <div className="space-y-3 px-4 pb-10 md:px-8 pt-6">
      <Breadcrumbs trail={[['Dashboard', '/'], ['Content calendar', null]]} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-[1.75rem] tracking-tight">
            <BackButton fallback="/" />
            <span className="font-extrabold">Content Calendar</span>
          </h1>
          <p className="mt-1 text-sm text-muted">{companyById[company].name}</p>
        </div>
        <Link to={`/planner?status=${encodeURIComponent(status)}`} className="text-sm font-bold text-brand hover:underline">Open in Planner →</Link>
      </div>

      {/* Switch between the statuses; the highlight slides to the picked one */}
      <nav aria-label="Post status" className="rounded-ui border border-line bg-card p-1">
        <div className="relative grid grid-cols-3">
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/3 rounded-lg bg-hover transition-transform duration-300 ease-out"
            style={{ transform: `translateX(${postStatuses.indexOf(def) * 100}%)` }}
          />
          {postStatuses.map((s) => (
            <Link
              key={s.slug}
              to={`/posts/${s.slug}`}
              aria-current={s.slug === slug ? 'page' : undefined}
              className={clsx(
                'relative flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold',
                s.slug === slug ? 'text-text' : 'text-muted hover:text-text',
              )}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: toneVar[s.tone] }} />
              {s.status}
            </Link>
          ))}
        </div>
      </nav>

      <PostList key={status} status={status} server={server} orderKey="gbed-personal-posts-view-order" editPages={editPages} />
    </div>
  )
}
